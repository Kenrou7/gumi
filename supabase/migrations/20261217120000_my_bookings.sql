-- Mis turnos: el alumno cancela su reserva (respetando la regla del comercio), ve sus
-- turnos con el límite para cancelar y el profe ve el historial de clases con asistencia.

-- ---------------------------------------------------------------- cancelar reserva
-- Cancela una reserva del alumno logueado. Una confirmada solo se puede cancelar si el
-- comercio lo permite (cancellation_enabled) y faltan al menos cancellation_hours: en ese
-- caso el crédito vuelve al mismo pack del que salió. Una pendiente no gastó crédito, así
-- que siempre se puede soltar mientras la clase no haya empezado.
-- Errores (message): booking_not_found, booking_not_cancellable, session_past,
-- cancellation_disabled, cancellation_too_late.
create function public.cancel_booking(p_booking_id uuid)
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

  -- Misma jerarquía de locks que book_session: primero la sesión, después la reserva.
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

  if v_booking.status = 'confirmed' and v_session.status <> 'cancelled' then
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

-- ---------------------------------------------------------------- mis turnos
-- Reservas del alumno logueado en el comercio, las más recientes primero (tope 100).
-- cancel_deadline: último momento para cancelar una confirmada (null si el comercio no
-- permite cancelar). Las pendientes se pueden soltar siempre.
create function public.get_my_bookings(p_slug text)
returns table (
  booking_id uuid,
  session_id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.booking_status,
  session_cancelled boolean,
  business_name text,
  business_address text,
  cancel_deadline timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select bk.id, s.id, s.title, s.starts_at, s.ends_at, bk.status, s.status = 'cancelled',
         b.name, coalesce(b.address, ''),
         case when b.cancellation_enabled
              then s.starts_at - make_interval(hours => b.cancellation_hours) end
  from public.business b
  join public.booking bk on bk.business_id = b.id
  join public.class_session s on s.id = bk.session_id and s.business_id = b.id
  where b.slug = p_slug and bk.user_id = (select auth.uid())
  order by s.starts_at desc
  limit 100;
$$;

-- ---------------------------------------------------------------- historial del profe
-- Clases ya empezadas del comercio (las últimas 30) con cuánta gente vino.
create function public.get_session_history(p_business_id uuid)
returns table (
  session_id uuid,
  title text,
  starts_at timestamptz,
  cancelled boolean,
  attended integer,
  no_show integer,
  booked integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select s.id, s.title, s.starts_at, s.status = 'cancelled',
         count(*) filter (where bk.status = 'attended')::int,
         count(*) filter (where bk.status = 'no_show')::int,
         count(*) filter (where bk.status in ('pending', 'confirmed', 'attended', 'no_show'))::int
  from public.class_session s
  left join public.booking bk on bk.session_id = s.id
  where s.business_id = p_business_id and s.starts_at <= now()
  group by s.id
  order by s.starts_at desc
  limit 30;
end $$;

revoke all on function public.cancel_booking(uuid), public.get_my_bookings(text),
  public.get_session_history(uuid) from public, anon, authenticated;
grant execute on function public.cancel_booking(uuid), public.get_my_bookings(text),
  public.get_session_history(uuid) to authenticated;
