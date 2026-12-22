-- Borrar una clase puntual: una clase suelta (sin horario semanal) o una sola semana de un
-- horario. Solo el staff del comercio, solo clases que todavía no empezaron y sin reservas
-- vivas: con reservas se cancela (cancel_class_session devuelve los créditos y avisa).
--
-- Una sesión que sale de un horario se regeneraría sola (ensure_class_sessions), así que al
-- borrarla queda anotado el día salteado. Se guarda el día local, no la hora: si después se
-- cambia la hora del horario semanal, ese día sigue sin clase. No guarda quién la borró: una
-- referencia a auth.users trabaría eliminar la cuenta del profe.

create table public.class_session_skip (
  business_id uuid not null references public.business (id) on delete cascade,
  template_id uuid not null,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (template_id, day),
  foreign key (template_id, business_id)
    references public.class_template (id, business_id) on delete cascade
);
alter table public.class_session_skip enable row level security;
create policy class_session_skip_staff_select on public.class_session_skip
  for select to authenticated using (public.is_business_staff(business_id));
-- Solo se escribe desde delete_class_session.
revoke all on public.class_session_skip from anon, authenticated;
grant select on public.class_session_skip to authenticated;

-- ---------------------------------------------------------------- generación
-- Igual que antes, pero tampoco recrea los días borrados a mano.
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
    and not exists (
      select 1 from public.class_session_skip skip
      where skip.template_id = t.id and skip.day = d.day
    )
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- ---------------------------------------------------------------- borrar una clase
-- Errores (message): session_started, session_has_bookings.
-- Una clase cancelada que tenía reservas tampoco se borra: borrarla se llevaría los avisos
-- de cancelación que les llegaron a los alumnos.
create function public.delete_class_session(p_session_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_timezone text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- Mismo orden de locks que book_session: primero la sesión, así nadie reserva en el medio.
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found or not public.is_business_staff(v_session.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_started' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.booking bk
    where bk.session_id = p_session_id
      and (bk.status <> 'cancelled' or v_session.status = 'cancelled')
  ) then
    raise exception 'session_has_bookings' using errcode = 'P0001';
  end if;

  if v_session.template_id is not null then
    select b.timezone into v_timezone from public.business b where b.id = v_session.business_id;
    -- Una clase movida se saltea en su día original: es el que la grilla volvería a crear.
    insert into public.class_session_skip (business_id, template_id, day)
    values (v_session.business_id, v_session.template_id,
            (coalesce(v_session.original_starts_at, v_session.starts_at) at time zone v_timezone)::date)
    on conflict do nothing;
  end if;
  delete from public.class_session where id = p_session_id;
end $$;

revoke all on function public.delete_class_session(uuid) from public, anon, authenticated;
grant execute on function public.delete_class_session(uuid) to authenticated;
