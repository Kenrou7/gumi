-- Panel del profe: aprobar/rechazar solicitudes con pack, ajustes manuales de créditos,
-- anotar por encima del cupo y asistencia. Todo movimiento de créditos queda en credit_ledger.
-- Todas las RPC exigen ser staff del comercio y bloquean la membresía del alumno para
-- serializar los movimientos de su saldo.

-- ---------------------------------------------------------------- helpers internos
-- Valida que quien llama es staff del comercio y devuelve su uid.
create function public.assert_staff(p_business_id uuid)
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_uid;
end $$;

-- Crea un pack con su movimiento de carga en el ledger y devuelve su id.
create function public.grant_pack(
  p_business_id uuid, p_user_id uuid, p_quantity integer, p_days integer,
  p_reason public.ledger_reason, p_note text, p_by uuid
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_pack_id uuid;
begin
  insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
  values (p_business_id, p_user_id, p_quantity, now() + make_interval(days => p_days), p_by)
  returning id into v_pack_id;
  insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, note, created_by)
  values (p_business_id, p_user_id, v_pack_id, p_quantity, p_reason, p_note, p_by);
  return v_pack_id;
end $$;

-- ---------------------------------------------------------------- solicitudes
-- Aprueba una reserva pendiente cargando un pack (cantidad + vencimiento, default 30 días):
-- la reserva pasa a confirmada y descuenta 1 del pack que vence primero.
-- Errores: booking_not_found, not_pending, session_past, invalid_quantity, invalid_days.
create function public.approve_pending_booking(
  p_booking_id uuid, p_quantity integer, p_days integer default 30
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_booking public.booking;
  v_starts timestamptz;
  v_pack_id uuid;
begin
  select * into v_booking from public.booking b where b.id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  v_uid := public.assert_staff(v_booking.business_id);
  if p_quantity is null or p_quantity < 1 then
    raise exception 'invalid_quantity' using errcode = 'P0001';
  end if;
  if p_days is null or p_days < 1 then
    raise exception 'invalid_days' using errcode = 'P0001';
  end if;
  if v_booking.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  select s.starts_at into v_starts from public.class_session s where s.id = v_booking.session_id;
  if v_starts <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;

  perform 1 from public.membership m
  where m.business_id = v_booking.business_id and m.user_id = v_booking.user_id for update;

  perform public.grant_pack(v_booking.business_id, v_booking.user_id, p_quantity, p_days,
                            'pack_load', 'Pack cargado al aprobar la solicitud', v_uid);
  v_pack_id := public.next_usable_pack(v_booking.business_id, v_booking.user_id);

  insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
  values (v_booking.business_id, v_booking.user_id, v_pack_id, p_booking_id, -1, 'booking', v_uid);
  update public.booking set status = 'confirmed' where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

-- Rechaza una reserva pendiente: libera el lugar (no gastó crédito).
create function public.reject_pending_booking(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_booking public.booking;
begin
  select * into v_booking from public.booking b where b.id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  perform public.assert_staff(v_booking.business_id);
  if v_booking.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  update public.booking set status = 'cancelled', cancelled_at = now() where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

-- ---------------------------------------------------------------- ajustes manuales
-- Suma (delta > 0: pack nuevo con vencimiento p_days) o resta (delta < 0: de los packs que
-- vencen primero) créditos. El motivo es obligatorio. Errores: invalid_delta, note_required,
-- invalid_days, not_a_member, insufficient_credits.
create function public.adjust_credits(
  p_business_id uuid, p_user_id uuid, p_delta integer, p_note text, p_days integer default 30
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.assert_staff(p_business_id);
  v_pack record;
  v_remaining integer := -coalesce(p_delta, 0);
  v_take integer;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if p_delta is null or p_delta = 0 then
    raise exception 'invalid_delta' using errcode = 'P0001';
  end if;
  if v_note = '' then
    raise exception 'note_required' using errcode = 'P0001';
  end if;
  if p_days is null or p_days < 1 then
    raise exception 'invalid_days' using errcode = 'P0001';
  end if;
  perform 1 from public.membership m
  where m.business_id = p_business_id and m.user_id = p_user_id for update;
  if not found then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;

  if p_delta > 0 then
    perform public.grant_pack(p_business_id, p_user_id, p_delta, p_days,
                              'manual_adjustment', v_note, v_uid);
    return;
  end if;

  for v_pack in
    select p.id,
           (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) as balance
    from public.credit_pack p
    where p.business_id = p_business_id and p.user_id = p_user_id and p.expires_at > now()
    order by p.expires_at, p.created_at
  loop
    continue when v_pack.balance <= 0;
    v_take := least(v_pack.balance, v_remaining);
    insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, note, created_by)
    values (p_business_id, p_user_id, v_pack.id, -v_take, 'manual_adjustment', v_note, v_uid);
    v_remaining := v_remaining - v_take;
    exit when v_remaining = 0;
  end loop;
  if v_remaining > 0 then
    -- La excepción aborta la transacción: no queda ningún movimiento parcial.
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;
end $$;

-- ---------------------------------------------------------------- sobrecupo
-- Anota al alumno aunque la clase esté llena. Con p_charge descuenta 1 crédito (error
-- no_credits si no tiene); sin p_charge queda confirmada sin movimiento de créditos (cortesía).
-- Errores: session_not_found, not_a_member, session_cancelled, session_past, already_booked,
-- no_credits.
create function public.add_over_capacity(p_session_id uuid, p_user_id uuid, p_charge boolean default true)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_session public.class_session;
  v_pack_id uuid;
  v_booking_id uuid;
begin
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  v_uid := public.assert_staff(v_session.business_id);
  perform 1 from public.membership m
  where m.business_id = v_session.business_id and m.user_id = p_user_id and m.status = 'active' for update;
  if not found then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;
  if v_session.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;
  if v_session.ends_at <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.booking bk
    where bk.session_id = p_session_id and bk.user_id = p_user_id and bk.status <> 'cancelled'
  ) then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;

  if p_charge then
    v_pack_id := public.next_usable_pack(v_session.business_id, p_user_id);
    if v_pack_id is null then
      raise exception 'no_credits' using errcode = 'P0001';
    end if;
  end if;

  insert into public.booking (business_id, session_id, user_id, status)
  values (v_session.business_id, p_session_id, p_user_id, 'confirmed')
  returning id into v_booking_id;
  if p_charge then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
    values (v_session.business_id, p_user_id, v_pack_id, v_booking_id, -1, 'booking',
            'Anotado por el profe', v_uid);
  end if;
  return v_booking_id;
end $$;

-- ---------------------------------------------------------------- asistencia
-- Marca presente (attended) o ausente (no_show) a alguien con reserva confirmada; se puede
-- corregir después. Solo cuando la clase ya empezó. No toca créditos: el lugar se gastó.
-- Errores: booking_not_found, session_not_started, not_markable.
create function public.mark_attendance(p_booking_id uuid, p_attended boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_booking public.booking;
  v_starts timestamptz;
begin
  select * into v_booking from public.booking b where b.id = p_booking_id for update;
  if not found then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  perform public.assert_staff(v_booking.business_id);
  if v_booking.status not in ('confirmed', 'attended', 'no_show') then
    raise exception 'not_markable' using errcode = 'P0001';
  end if;
  select s.starts_at into v_starts from public.class_session s where s.id = v_booking.session_id;
  if v_starts > now() then
    raise exception 'session_not_started' using errcode = 'P0001';
  end if;
  update public.booking
  set status = (case when p_attended then 'attended' else 'no_show' end)::public.booking_status
  where id = p_booking_id;
end $$;

-- ---------------------------------------------------------------- consultas del panel
-- Solicitudes pendientes de clases que todavía no empezaron.
create function public.get_pending_requests(p_business_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, session_id uuid,
  session_title text, starts_at timestamptz, requested_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select bk.id, bk.user_id, m.full_name, s.id, s.title, s.starts_at, bk.created_at
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  join public.class_session s on s.id = bk.session_id
  where bk.business_id = p_business_id and bk.status = 'pending' and s.starts_at > now()
  order by s.starts_at, bk.created_at;
end $$;

-- Alumnos con créditos vigentes y el vencimiento del primer pack con saldo.
create function public.get_students_overview(p_business_id uuid)
returns table (
  user_id uuid, full_name text, status public.membership_status,
  credits integer, next_expiry timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select m.user_id, m.full_name, m.status,
         coalesce(sum(pb.balance), 0)::integer,
         min(pb.expires_at) filter (where pb.balance > 0)
  from public.membership m
  left join (
    select p.user_id, p.expires_at,
           (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) as balance
    from public.credit_pack p
    where p.business_id = p_business_id and p.expires_at > now()
  ) pb on pb.user_id = m.user_id
  where m.business_id = p_business_id
  group by m.user_id, m.full_name, m.status
  order by m.full_name;
end $$;

-- Quién viene a la clase (todas las reservas vivas).
create function public.get_session_roster(p_session_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, status public.booking_status
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_business_id uuid;
begin
  select s.business_id into v_business_id from public.class_session s where s.id = p_session_id;
  if v_business_id is null then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  perform public.assert_staff(v_business_id);
  return query
  select bk.id, bk.user_id, m.full_name, bk.status
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  where bk.session_id = p_session_id and bk.status <> 'cancelled'
  order by m.full_name;
end $$;

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.assert_staff(uuid),
  public.grant_pack(uuid, uuid, integer, integer, public.ledger_reason, text, uuid),
  public.approve_pending_booking(uuid, integer, integer),
  public.reject_pending_booking(uuid),
  public.adjust_credits(uuid, uuid, integer, text, integer),
  public.add_over_capacity(uuid, uuid, boolean),
  public.mark_attendance(uuid, boolean),
  public.get_pending_requests(uuid),
  public.get_students_overview(uuid),
  public.get_session_roster(uuid)
  from public, anon, authenticated;
grant execute on function
  public.approve_pending_booking(uuid, integer, integer),
  public.reject_pending_booking(uuid),
  public.adjust_credits(uuid, uuid, integer, text, integer),
  public.add_over_capacity(uuid, uuid, boolean),
  public.mark_attendance(uuid, boolean),
  public.get_pending_requests(uuid),
  public.get_students_overview(uuid),
  public.get_session_roster(uuid)
  to authenticated;
