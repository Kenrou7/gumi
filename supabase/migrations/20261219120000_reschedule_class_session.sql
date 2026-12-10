-- Mover o cambiar una clase puntual sin tocar el horario semanal: fecha, hora, duración y
-- cupo de esa sesión. La sesión queda marcada como modificada (original_starts_at) para que
-- la regeneración desde la grilla ni la pise ni cree otra en el horario original.

alter table public.class_session
  add column original_starts_at timestamptz,
  add column rescheduled_at timestamptz;

-- Bitácora de cambios: es el evento al que se engancha el aviso a los alumnos (Fase 2).
create table public.class_session_change (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  session_id uuid not null references public.class_session (id) on delete cascade,
  previous_starts_at timestamptz not null,
  previous_ends_at timestamptz not null,
  previous_capacity integer not null,
  new_starts_at timestamptz not null,
  new_ends_at timestamptz not null,
  new_capacity integer not null,
  changed_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);
create index class_session_change_session_idx on public.class_session_change (session_id);
alter table public.class_session_change enable row level security;
create policy class_session_change_staff_select on public.class_session_change
  for select to authenticated using (public.is_business_staff(business_id));
-- Solo se escribe desde reschedule_class_session.
revoke all on public.class_session_change from anon, authenticated;
grant select on public.class_session_change to authenticated;

-- ---------------------------------------------------------------- generación
-- Igual que antes, pero no recrea una sesión cuyo horario original fue movido.
create or replace function public.generate_class_sessions(p_business_id uuid, p_weeks integer default 4)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer;
begin
  insert into public.class_session (business_id, template_id, instructor_id, title,
                                    starts_at, ends_at, capacity)
  select t.business_id, t.id, t.instructor_id, t.title,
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
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- Al tocar la grilla: tampoco se borran las sesiones ya modificadas a mano.
create or replace function public.class_template_resync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_template public.class_template;
begin
  if tg_op = 'DELETE' then v_template := old; else v_template := new; end if;
  delete from public.class_session s
  where s.template_id = v_template.id
    and s.starts_at > now()
    and s.status = 'scheduled'
    and s.original_starts_at is null
    and not exists (
      select 1 from public.booking bk where bk.session_id = s.id and bk.status <> 'cancelled'
    );
  if tg_op <> 'DELETE' then
    perform public.generate_class_sessions(v_template.business_id);
  end if;
  return v_template;
end $$;

-- ---------------------------------------------------------------- mover una clase
-- Cambia fecha/hora, duración y cupo de una sesión futura. Las reservas se mantienen; si el
-- cupo nuevo queda por debajo de las reservas vivas se rechaza (no se echa a nadie: el profe
-- cancela esas reservas a mano si de verdad hace falta).
-- Errores (message): session_cancelled, session_started, start_in_past, invalid_duration,
-- invalid_capacity, capacity_below_booked, session_conflict.
create function public.reschedule_class_session(
  p_session_id uuid,
  p_starts_at timestamptz,
  p_duration_minutes integer,
  p_capacity integer
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_booked integer;
  v_ends_at timestamptz;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- Mismo orden de locks que book_session: primero la sesión.
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found or not public.is_business_staff(v_session.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_session.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_started' using errcode = 'P0001';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'start_in_past' using errcode = 'P0001';
  end if;
  if p_duration_minutes is null or p_duration_minutes not between 1 and 480 then
    raise exception 'invalid_duration' using errcode = 'P0001';
  end if;
  if p_capacity is null or p_capacity not between 1 and 500 then
    raise exception 'invalid_capacity' using errcode = 'P0001';
  end if;

  select count(*) into v_booked from public.booking bk
  where bk.session_id = p_session_id and bk.status <> 'cancelled';
  if p_capacity < v_booked then
    raise exception 'capacity_below_booked' using errcode = 'P0001';
  end if;

  if v_session.template_id is not null and exists (
    select 1 from public.class_session o
    where o.template_id = v_session.template_id and o.starts_at = p_starts_at and o.id <> p_session_id
  ) then
    raise exception 'session_conflict' using errcode = 'P0001';
  end if;

  v_ends_at := p_starts_at + make_interval(mins => p_duration_minutes);
  update public.class_session
  set starts_at = p_starts_at,
      ends_at = v_ends_at,
      capacity = p_capacity,
      -- Se guarda la primera fecha original: mover dos veces no la pierde.
      original_starts_at = coalesce(original_starts_at, v_session.starts_at),
      rescheduled_at = now()
  where id = p_session_id;

  insert into public.class_session_change (business_id, session_id, previous_starts_at,
    previous_ends_at, previous_capacity, new_starts_at, new_ends_at, new_capacity, changed_by)
  values (v_session.business_id, p_session_id, v_session.starts_at, v_session.ends_at,
          v_session.capacity, p_starts_at, v_ends_at, p_capacity, v_uid);
end $$;

-- ---------------------------------------------------------------- cancelar reserva
-- Igual que antes, pero si la clase se movió después de reservar el cambio no fue del
-- alumno: cancela sin la ventana ni el interruptor de cancelación del comercio (el crédito
-- vuelve igual).
create or replace function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.booking;
  v_session public.class_session;
  v_business public.business;
  v_charged integer;
  v_pack_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select s.* into v_session from public.class_session s
  where s.id = (select bk.session_id from public.booking bk where bk.id = p_booking_id)
  for update;
  select * into v_booking from public.booking bk
  where bk.id = p_booking_id and bk.user_id = v_uid for update;
  if v_session.id is null or v_booking.id is null then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  if v_booking.status not in ('pending', 'confirmed') then
    raise exception 'booking_not_cancellable' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;

  if v_booking.status = 'confirmed' and v_session.status <> 'cancelled'
     and not (v_session.rescheduled_at is not null and v_session.rescheduled_at > v_booking.created_at) then
    select * into v_business from public.business b where b.id = v_booking.business_id;
    if not v_business.cancellation_enabled then
      raise exception 'cancellation_disabled' using errcode = 'P0001';
    end if;
    if v_session.starts_at < now() + make_interval(hours => v_business.cancellation_hours) then
      raise exception 'cancellation_too_late' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
    into v_charged, v_pack_id
  from public.credit_ledger l where l.booking_id = v_booking.id;
  if v_charged > 0 then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
    values (v_booking.business_id, v_uid, v_pack_id, v_booking.id, v_charged,
            'cancel_refund', 'Cancelada por el alumno', v_uid);
  end if;
  update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
end $$;

revoke all on function public.reschedule_class_session(uuid, timestamptz, integer, integer)
  from public, anon, authenticated;
grant execute on function public.reschedule_class_session(uuid, timestamptz, integer, integer)
  to authenticated;
