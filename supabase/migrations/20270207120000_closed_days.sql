-- Cerrar días (vacaciones, feriados): el profe elige un rango de fechas y todas las clases de
-- esos días se cancelan juntas, con la misma lógica que cancel_class_session (devuelve el
-- crédito a quien lo había gastado y avisa a los alumnos por el trigger de notificaciones:
-- ese es el evento "class_cancelled" que la Fase 2 engancha).
--
-- El cierre queda guardado: la generación de sesiones no vuelve a crear clases en esos días.
-- Borrar un cierre futuro reactiva las clases que cerró; las reservas ya canceladas no se
-- restauran.

-- ---------------------------------------------------------------- tabla
create table public.closed_period (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  from_day date not null,
  to_day date not null,
  reason text check (reason is null or char_length(reason) between 1 and 60),
  created_at timestamptz not null default now(),
  constraint closed_period_range check (to_day >= from_day and to_day - from_day <= 365)
);
create index closed_period_business_idx on public.closed_period (business_id, to_day);

alter table public.closed_period enable row level security;
create policy closed_period_staff_select on public.closed_period
  for select to authenticated using (public.is_business_staff(business_id));
-- Solo se escribe desde close_days / delete_closed_period.
revoke all on public.closed_period from anon, authenticated;
grant select on public.closed_period to authenticated;

-- Qué cierre canceló cada clase: es lo que permite reactivarla al borrar el cierre.
alter table public.class_session
  add column closed_period_id uuid references public.closed_period (id) on delete set null;

-- ---------------------------------------------------------------- cancelar (lógica común)
-- Interna: el que llama ya verificó el permiso. Cancela la clase y devuelve el crédito al pack
-- del que salió. Devuelve cuántas reservas vivas canceló.
create function public.cancel_session_core(p_session_id uuid, p_uid uuid, p_period_id uuid default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.class_session;
  v_booking record;
  v_charged integer;
  v_pack_id uuid;
  v_count integer := 0;
begin
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if v_session.status = 'cancelled' then
    raise exception 'session already cancelled' using errcode = 'P0001';
  end if;

  update public.class_session set status = 'cancelled', closed_period_id = p_period_id
  where id = p_session_id;

  for v_booking in
    select bk.id, bk.user_id from public.booking bk
    where bk.session_id = p_session_id and bk.status in ('pending', 'confirmed')
    for update
  loop
    select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
      into v_charged, v_pack_id
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
      values (v_session.business_id, v_booking.user_id, v_pack_id, v_booking.id, v_charged,
              'cancel_refund', 'Clase cancelada por el profe', p_uid);
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

create or replace function public.cancel_class_session(p_session_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found or not public.is_business_staff(v_session.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.cancel_session_core(p_session_id, v_uid);
end $$;

-- ---------------------------------------------------------------- generación
-- Igual que antes, pero tampoco crea clases en los días cerrados.
create or replace function public.generate_class_sessions(p_business_id uuid, p_weeks integer default 4)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer;
begin
  insert into public.class_session (business_id, template_id, instructor_id, title, activity_id,
                                    starts_at, ends_at, capacity)
  select t.business_id, t.id, t.instructor_id, t.title, t.activity_id,
         ((d.day + t.start_time) at time zone b.timezone),
         ((d.day + t.start_time) at time zone b.timezone) + make_interval(mins => t.duration_minutes),
         coalesce(t.capacity, b.default_capacity)
  from public.business b
  join public.class_template t on t.business_id = b.id and t.active
  cross join lateral generate_series(0, least(greatest(p_weeks, 1), 12) * 7 - 1) as g(offset_days)
  cross join lateral (select (now() at time zone b.timezone)::date + g.offset_days as day) d
  where b.id = p_business_id
    and extract(dow from d.day) = t.weekday
    and ((d.day + t.start_time) at time zone b.timezone) > now()
    and not exists (
      select 1 from public.class_session moved
      where moved.template_id = t.id
        and moved.original_starts_at = ((d.day + t.start_time) at time zone b.timezone)
    )
    and not exists (
      select 1 from public.class_session_skip skip
      where skip.template_id = t.id and skip.day = d.day
    )
    and not exists (
      select 1 from public.closed_period cp
      where cp.business_id = b.id and d.day between cp.from_day and cp.to_day
    )
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- ---------------------------------------------------------------- vista previa y cierre
-- Errores (message): invalid_range (hasta antes que desde, o más de un año), past_range (empieza
-- antes de hoy), overlaps_existing (ya hay un cierre que se pisa con ese rango).
create function public.assert_closable_range(p_business_id uuid, p_from date, p_to date)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_today date;
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 365 then
    raise exception 'invalid_range' using errcode = 'P0001';
  end if;
  select (now() at time zone b.timezone)::date into v_today from public.business b where b.id = p_business_id;
  if p_from < v_today then
    raise exception 'past_range' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.closed_period cp
    where cp.business_id = p_business_id and cp.from_day <= p_to and cp.to_day >= p_from
  ) then
    raise exception 'overlaps_existing' using errcode = 'P0001';
  end if;
end $$;

-- Cuántas clases y cuántas reservas vivas se cancelarían. No cambia nada.
create function public.preview_close_days(p_business_id uuid, p_from date, p_to date)
returns table (sessions integer, bookings integer)
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.assert_closable_range(p_business_id, p_from, p_to);
  return query
  select count(distinct s.id)::integer, count(bk.id)::integer
  from public.class_session s
  join public.business b on b.id = s.business_id
  left join public.booking bk on bk.session_id = s.id and bk.status in ('pending', 'confirmed')
  where s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
    and (s.starts_at at time zone b.timezone)::date between p_from and p_to;
end $$;

-- Cierra los días: guarda el cierre y cancela cada clase del rango. Devuelve el id del cierre,
-- cuántas clases y cuántas reservas se cancelaron.
create function public.close_days(p_business_id uuid, p_from date, p_to date, p_reason text default null)
returns table (period_id uuid, sessions integer, bookings integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_period_id uuid;
  v_session_id uuid;
  v_sessions integer := 0;
  v_bookings integer := 0;
begin
  perform public.assert_closable_range(p_business_id, p_from, p_to);
  if v_reason is not null and char_length(v_reason) > 60 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;

  insert into public.closed_period (business_id, from_day, to_day, reason)
  values (p_business_id, p_from, p_to, v_reason)
  returning id into v_period_id;

  for v_session_id in
    select s.id from public.class_session s
    join public.business b on b.id = s.business_id
    where s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
      and (s.starts_at at time zone b.timezone)::date between p_from and p_to
    order by s.id
  loop
    v_bookings := v_bookings + public.cancel_session_core(v_session_id, v_uid, v_period_id);
    v_sessions := v_sessions + 1;
  end loop;
  return query select v_period_id, v_sessions, v_bookings;
end $$;

-- Borra un cierre que todavía no terminó: las clases que cerró vuelven y se generan las que
-- falten. Las reservas canceladas no se restauran. Devuelve cuántas clases volvieron.
-- Errores (message): period_over (el cierre ya terminó).
create function public.delete_closed_period(p_period_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_period public.closed_period;
  v_today date;
  v_back integer;
begin
  select * into v_period from public.closed_period cp where cp.id = p_period_id for update;
  if (select auth.uid()) is null or not found or not public.is_business_staff(v_period.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select (now() at time zone b.timezone)::date into v_today from public.business b where b.id = v_period.business_id;
  if v_period.to_day < v_today then
    raise exception 'period_over' using errcode = 'P0001';
  end if;

  update public.class_session set status = 'scheduled', closed_period_id = null
  where closed_period_id = p_period_id and starts_at > now();
  get diagnostics v_back = row_count;
  delete from public.closed_period where id = p_period_id;
  perform public.generate_class_sessions(v_period.business_id);
  return v_back;
end $$;

revoke all on function public.cancel_session_core(uuid, uuid, uuid),
  public.assert_closable_range(uuid, date, date), public.cancel_class_session(uuid),
  public.preview_close_days(uuid, date, date), public.close_days(uuid, date, date, text),
  public.delete_closed_period(uuid) from public, anon, authenticated;
grant execute on function public.cancel_class_session(uuid), public.preview_close_days(uuid, date, date),
  public.close_days(uuid, date, date, text), public.delete_closed_period(uuid) to authenticated;
