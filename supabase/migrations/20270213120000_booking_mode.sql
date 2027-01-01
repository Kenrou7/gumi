-- Servicios (épica "Turnos por servicio", carta de formato): cada comercio elige UNA forma de
-- reservar. 'fixed' = horarios fijos con cupo (clases); 'free' = horas libres de un servicio
-- dentro de la disponibilidad. Cambiar es inmediato y respeta lo reservado: no se cancela ninguna
-- reserva ni se tocan créditos. Lo cargado en el otro formato queda guardado e inactivo.

alter table public.business
  add column booking_mode text not null default 'fixed' check (booking_mode in ('fixed', 'free'));
-- Solo se cambia por set_booking_mode (valida lo mínimo y ajusta las clases): sin update directo.

-- Clases que dejaron de ofrecerse por el formato (no por decisión del profe): al volver a
-- horarios fijos se reabren.
alter table public.class_session add column closed_by_mode boolean not null default false;

-- ---------------------------------------------------------------- lectura pública
create function public.get_business_booking_mode_by_slug(p_slug text)
returns text
language sql stable security definer set search_path = ''
as $$
  select b.booking_mode from public.business b where b.slug = p_slug
$$;
revoke all on function public.get_business_booking_mode_by_slug(text) from public;
grant execute on function public.get_business_booking_mode_by_slug(text) to anon, authenticated;

-- ---------------------------------------------------------------- alta del comercio
drop function public.create_business(text, text, text, text, text, boolean, numeric, numeric);
create function public.create_business(
  p_name text,
  p_slug text,
  p_address text default null,
  p_contact_phone text default null,
  p_description text default null,
  p_cancellation_enabled boolean default true,
  p_latitude numeric default null,
  p_longitude numeric default null,
  p_booking_mode text default 'fixed'
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_display_name text;
  v_free_plan uuid;
  v_address text := nullif(btrim(p_address), '');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_booking_mode not in ('fixed', 'free') then
    raise exception 'invalid_booking_mode' using errcode = 'P0001';
  end if;
  if public.is_reserved_slug(p_slug) then
    raise exception 'slug reserved' using errcode = 'P0001';
  end if;
  -- v1: un comercio por dueño.
  if exists (select 1 from public.business b where b.owner_id = v_uid) then
    raise exception 'business already exists' using errcode = 'P0001';
  end if;
  select pr.full_name into v_display_name from public.profile pr where pr.user_id = v_uid;
  if v_display_name is null then
    raise exception 'profile required' using errcode = 'P0001';
  end if;
  select p.id into v_free_plan from public.plan p where p.code = 'free';

  insert into public.business (name, slug, owner_id, address, contact_phone, description,
                               cancellation_enabled, latitude, longitude, booking_mode)
  values (btrim(p_name), p_slug, v_uid, v_address, nullif(btrim(p_contact_phone), ''),
          nullif(btrim(p_description), ''), p_cancellation_enabled,
          case when v_address is null then null else p_latitude end,
          case when v_address is null then null else p_longitude end,
          p_booking_mode)
  returning id into v_business_id;

  insert into public.instructor (business_id, user_id, display_name)
  values (v_business_id, v_uid, v_display_name);

  insert into public.subscription (business_id, plan_id) values (v_business_id, v_free_plan);
  return v_business_id;
end $$;
revoke all on function public.create_business(text, text, text, text, text, boolean, numeric, numeric, text)
  from public, anon, authenticated;
grant execute on function public.create_business(text, text, text, text, text, boolean, numeric, numeric, text)
  to authenticated;

-- ---------------------------------------------------------------- un solo "Cerrar días"
-- Los días cerrados (Agenda) también cierran la disponibilidad de servicios.
create or replace function public.business_windows_on(p_business_id uuid, p_day date)
returns table (start_time time, end_time time)
language sql stable security invoker set search_path = ''
as $$
  select w.start_time, w.end_time
  from public.availability_window w
  where w.business_id = p_business_id and w.weekday = extract(dow from p_day)::int
    and not exists (
      select 1 from public.availability_exception e
      where e.business_id = p_business_id and e.day = p_day and e.kind = 'closed')
    and not exists (
      select 1 from public.closed_period cp
      where cp.business_id = p_business_id and p_day between cp.from_day and cp.to_day)
  union all
  select e.start_time, e.end_time
  from public.availability_exception e
  where e.business_id = p_business_id and e.day = p_day and e.kind = 'extra'
    and not exists (
      select 1 from public.closed_period cp
      where cp.business_id = p_business_id and p_day between cp.from_day and cp.to_day)
  order by 1, 2
$$;

-- ---------------------------------------------------------------- generación de clases
-- Solo en horarios fijos. Tampoco crea una clase que pise un turno de servicio ya tomado, ni en
-- un día cerrado por una excepción de la disponibilidad.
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
  where b.id = p_business_id and b.booking_mode = 'fixed'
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
    and not exists (
      select 1 from public.availability_exception e
      where e.business_id = b.id and e.day = d.day and e.kind = 'closed'
    )
    and not exists (
      select 1 from public.service_appointment a
      where a.business_id = b.id and a.status = 'confirmed'
        and a.starts_at < ((d.day + t.start_time) at time zone b.timezone) + make_interval(mins => t.duration_minutes)
        and ((d.day + t.start_time) at time zone b.timezone) < a.blocked_until
    )
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- ---------------------------------------------------------------- horarios libres
-- Sin resultados si el comercio está en horarios fijos. Además de los turnos de servicio, esquiva
-- las clases vigentes (con anotados) que quedaron al cambiar de formato.
create or replace function public.get_service_free_starts(p_service_id uuid, p_day date)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_service public.service;
  v_tz text;
  v_prep interval;
  v_dur interval;
  v_win record;
  v_close timestamptz;
  v_cursor timestamptz;
  v_blocked_until timestamptz;
  v_conflict timestamptz;
begin
  select s.* into v_service from public.service s where s.id = p_service_id and s.active;
  if not found then
    return;
  end if;
  select b.timezone, make_interval(mins => b.prep_minutes) into v_tz, v_prep
  from public.business b
  where b.id = v_service.business_id and b.paused_at is null and b.booking_mode = 'free';
  if not found then
    return;
  end if;
  v_dur := make_interval(mins => v_service.duration_minutes);

  for v_win in select * from public.business_windows_on(v_service.business_id, p_day) loop
    v_cursor := (p_day + v_win.start_time) at time zone v_tz;
    v_close := (p_day + v_win.end_time) at time zone v_tz;
    while v_cursor + v_dur <= v_close loop
      v_blocked_until := v_cursor + v_dur + v_prep;
      select max(c.until_at) into v_conflict
      from (
        select a.starts_at as from_at, a.blocked_until as until_at
        from public.service_appointment a
        where a.business_id = v_service.business_id and a.status = 'confirmed'
        union all
        select cs.starts_at, cs.ends_at
        from public.class_session cs
        where cs.business_id = v_service.business_id and cs.status = 'scheduled'
      ) c
      where c.from_at < v_blocked_until and v_cursor < c.until_at;
      if v_conflict is not null then
        v_cursor := v_conflict;  -- el próximo inicio posible es el fin de esa reserva (más su preparación)
        continue;
      end if;
      if v_cursor > now() then
        starts_at := v_cursor;
        ends_at := v_cursor + v_dur;
        return next;
      end if;
      v_cursor := v_blocked_until;
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------- una clase sin anotados
-- En horarios libres, una clase que quedó en pie solo vive mientras tenga anotados: si todos
-- cancelan, deja de ofrecerse y su horario se libera.
create function public.release_empty_class_session()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.status in ('pending', 'confirmed') and new.status not in ('pending', 'confirmed')
     and exists (
       select 1 from public.class_session s join public.business b on b.id = s.business_id
       where s.id = new.session_id and s.status = 'scheduled' and s.starts_at > now()
         and b.booking_mode = 'free')
     and not exists (
       select 1 from public.booking bk
       where bk.session_id = new.session_id and bk.status in ('pending', 'confirmed'))
  then
    update public.class_session set status = 'cancelled', closed_by_mode = true
    where id = new.session_id;
  end if;
  return null;
end $$;
revoke all on function public.release_empty_class_session() from public, anon, authenticated;
create trigger booking_release_empty_session after update of status on public.booking
  for each row execute function public.release_empty_class_session();

-- ---------------------------------------------------------------- cambiar de formato
-- Qué falta y qué pasaría, sin cambiar nada. missing: 'services' | 'windows' | 'templates'
-- (lo mínimo para activar el formato destino). kept_*: clases con anotados que siguen en pie
-- (solo al pasar a horas libres); closing_sessions: clases sin anotados que dejan de ofrecerse;
-- service_appointments: turnos de servicio tomados, que se respetan.
create function public.preview_booking_mode_change(p_business_id uuid, p_mode text)
returns table (missing text[], kept_sessions integer, kept_bookings integer,
               closing_sessions integer, service_appointments integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_missing text[] := '{}';
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_mode not in ('fixed', 'free') then
    raise exception 'invalid_booking_mode' using errcode = 'P0001';
  end if;
  if p_mode = 'free' then
    if not exists (select 1 from public.service s where s.business_id = p_business_id and s.active) then
      v_missing := array_append(v_missing, 'services');
    end if;
    if not exists (select 1 from public.availability_window w where w.business_id = p_business_id) then
      v_missing := array_append(v_missing, 'windows');
    end if;
  elsif not exists (select 1 from public.class_template t where t.business_id = p_business_id and t.active) then
    v_missing := array_append(v_missing, 'templates');
  end if;

  return query
  select v_missing,
    (select count(*)::integer from public.class_session s
      where p_mode = 'free' and s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
        and exists (select 1 from public.booking bk where bk.session_id = s.id and bk.status in ('pending', 'confirmed'))),
    (select count(*)::integer from public.booking bk
      join public.class_session s on s.id = bk.session_id
      where p_mode = 'free' and bk.business_id = p_business_id and bk.status in ('pending', 'confirmed')
        and s.status = 'scheduled' and s.starts_at > now()),
    (select count(*)::integer from public.class_session s
      where p_mode = 'free' and s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
        and not exists (select 1 from public.booking bk where bk.session_id = s.id and bk.status in ('pending', 'confirmed'))),
    (select count(*)::integer from public.service_appointment a
      where a.business_id = p_business_id and a.status = 'confirmed' and a.starts_at > now());
end $$;

-- Cambia el formato en una sola transacción. Errores (message): needs_service, needs_window,
-- needs_template (falta lo mínimo), unchanged (ya está en ese formato), invalid_booking_mode.
-- Devuelve cuántas clases dejaron de ofrecerse, cuántas volvieron a abrirse y cuántas no
-- pudieron volver porque pisan un turno de servicio.
create function public.set_booking_mode(p_business_id uuid, p_mode text)
returns table (closed_sessions integer, reopened_sessions integer, skipped_sessions integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_current text;
  v_missing text[];
  v_closed integer := 0;
  v_reopened integer := 0;
  v_skipped integer := 0;
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_mode not in ('fixed', 'free') then
    raise exception 'invalid_booking_mode' using errcode = 'P0001';
  end if;
  select b.booking_mode into v_current from public.business b where b.id = p_business_id for update;
  if v_current = p_mode then
    raise exception 'unchanged' using errcode = 'P0001';
  end if;
  select pv.missing into v_missing from public.preview_booking_mode_change(p_business_id, p_mode) pv;
  if 'services' = any (v_missing) then
    raise exception 'needs_service' using errcode = 'P0001';
  elsif 'windows' = any (v_missing) then
    raise exception 'needs_window' using errcode = 'P0001';
  elsif 'templates' = any (v_missing) then
    raise exception 'needs_template' using errcode = 'P0001';
  end if;

  update public.business set booking_mode = p_mode where id = p_business_id;

  if p_mode = 'free' then
    -- Las clases con anotados siguen en pie; las demás dejan de ofrecerse.
    update public.class_session s set status = 'cancelled', closed_by_mode = true
    where s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
      and not exists (
        select 1 from public.booking bk where bk.session_id = s.id and bk.status in ('pending', 'confirmed'));
    get diagnostics v_closed = row_count;
  else
    select count(*)::integer into v_skipped from public.class_session s
    where s.business_id = p_business_id and s.closed_by_mode and s.starts_at > now()
      and exists (select 1 from public.service_appointment a
                  where a.business_id = p_business_id and a.status = 'confirmed'
                    and a.starts_at < s.ends_at and s.starts_at < a.blocked_until);
    update public.class_session s set status = 'scheduled', closed_by_mode = false
    where s.business_id = p_business_id and s.closed_by_mode and s.starts_at > now()
      and not exists (select 1 from public.service_appointment a
                      where a.business_id = p_business_id and a.status = 'confirmed'
                        and a.starts_at < s.ends_at and s.starts_at < a.blocked_until);
    get diagnostics v_reopened = row_count;
    -- Las que pisan un turno quedan cerradas: esa fecha no se crea.
    update public.class_session set closed_by_mode = false
    where business_id = p_business_id and closed_by_mode and starts_at > now();
    perform public.generate_class_sessions(p_business_id);
  end if;
  return query select v_closed, v_reopened, v_skipped;
end $$;

revoke all on function public.preview_booking_mode_change(uuid, text), public.set_booking_mode(uuid, text)
  from public, anon, authenticated;
grant execute on function public.preview_booking_mode_change(uuid, text), public.set_booking_mode(uuid, text)
  to authenticated;
