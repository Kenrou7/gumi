-- Config por comercio "el profe valida cada reserva" (lugares con secretaría): toda reserva
-- queda pendiente hasta que el profe la confirma; recién ahí se descuenta el crédito.
alter table public.business add column requires_validation boolean not null default false;
grant update (requires_validation) on public.business to authenticated;

-- ---------------------------------------------------------------- reservar
-- Igual que antes, pero con "el profe valida" aun con crédito la reserva queda pendiente y no
-- descuenta nada (lo hace validate_booking). Errores nuevos: validation_too_late (con crédito,
-- a menos de 2 h: la liberación de pendientes la cancelaría antes de que el profe la vea).
create or replace function public.book_session(
  p_session_id uuid, p_seats integer default 1, p_companion text default null
)
returns table (booking_id uuid, status public.booking_status)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_member_status public.membership_status;
  v_pack_id uuid;
  v_validates boolean;
  v_booking_id uuid;
  v_status public.booking_status;
  v_companion text := nullif(btrim(coalesce(p_companion, '')), '');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_seats is null or p_seats < 1 or p_seats > 10
     or (v_companion is not null and (p_seats = 1 or char_length(v_companion) > 60)) then
    raise exception 'invalid_seats' using errcode = 'P0001';
  end if;

  -- El lock de la sesión serializa las reservas de una misma clase: sin sobrecupo.
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;

  perform public.ensure_student_membership(v_session.business_id);
  select m.status into v_member_status from public.membership m
  where m.business_id = v_session.business_id and m.user_id = v_uid for update;
  if v_member_status is distinct from 'active' then
    raise exception 'membership_blocked' using errcode = 'P0001';
  end if;

  if v_session.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.booking bk
    where bk.session_id = p_session_id and bk.user_id = v_uid and bk.status <> 'cancelled'
  ) then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;
  -- El cupo cuenta lugares: tienen que entrar todos.
  if (select coalesce(sum(bk.seats), 0) from public.booking bk
      where bk.session_id = p_session_id and bk.status <> 'cancelled') + p_seats > v_session.capacity then
    raise exception 'session_full' using errcode = 'P0001';
  end if;

  v_pack_id := public.next_usable_pack(v_session.business_id, v_uid, p_seats);
  if v_pack_id is null and p_seats > 1 then
    raise exception 'no_pack_for_seats' using errcode = 'P0001';
  end if;
  if v_pack_id is null and v_session.starts_at <= now() + interval '2 hours' then
    raise exception 'no_credits_too_late' using errcode = 'P0001';
  end if;
  select b.requires_validation into v_validates
  from public.business b where b.id = v_session.business_id;
  if v_validates and v_pack_id is not null and v_session.starts_at <= now() + interval '2 hours' then
    raise exception 'validation_too_late' using errcode = 'P0001';
  end if;
  v_status := case when v_pack_id is null or v_validates then 'pending' else 'confirmed' end;

  insert into public.booking (business_id, session_id, user_id, status, seats, companion_name)
  values (v_session.business_id, p_session_id, v_uid, v_status, p_seats, v_companion)
  returning id into v_booking_id;

  if v_status = 'confirmed' then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
    values (v_session.business_id, v_uid, v_pack_id, v_booking_id, -1, 'booking', v_uid);
  else
    insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
    values (v_session.business_id, 'pending_booking', v_booking_id, v_uid, p_session_id);
  end if;

  return query select v_booking_id, v_status;
end $$;

-- ---------------------------------------------------------------- validar una reserva
-- Confirma una reserva pendiente (sin pedido de pago) con los créditos del alumno: descuenta
-- uno del pack que vence primero. Sin créditos vigentes se aprueba cargando un pack.
create function public.validate_booking(p_booking_id uuid)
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
  if v_booking.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if v_booking.payment_request_id is not null then
    raise exception 'has_payment_request' using errcode = 'P0001';
  end if;
  select s.starts_at into v_starts from public.class_session s where s.id = v_booking.session_id;
  if v_starts <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;

  perform 1 from public.membership m
  where m.business_id = v_booking.business_id and m.user_id = v_booking.user_id for update;
  v_pack_id := public.next_usable_pack(v_booking.business_id, v_booking.user_id, v_booking.seats);
  if v_pack_id is null then
    raise exception 'no_credits' using errcode = 'P0001';
  end if;

  insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
  values (v_booking.business_id, v_booking.user_id, v_pack_id, p_booking_id, -1, 'booking', v_uid);
  update public.booking set status = 'confirmed' where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

revoke all on function public.validate_booking(uuid) from public, anon;
grant execute on function public.validate_booking(uuid) to authenticated;

-- ---------------------------------------------------------------- pedido de pago
-- Igual que antes; con "el profe valida", las clases que cubren los créditos también quedan
-- pendientes (sin pedido de pago y sin descontar): el profe las confirma con validate_booking.
create or replace function public.create_payment_request(p_session_ids uuid[], p_lines jsonb default '[]')
returns table (request_id uuid, confirmed_count integer, pending_count integer)
language plpgsql security definer set search_path = ''
as $$
declare
  c_max_sessions constant integer := 20;
  -- La clase suelta no tiene vencimiento propio: sus créditos duran lo mismo que un pack por defecto.
  c_single_days constant integer := 30;
  v_uid uuid := (select auth.uid());
  v_sessions public.class_session[];
  v_session public.class_session;
  v_business_id uuid;
  v_member_status public.membership_status;
  v_validates boolean;
  v_credits integer;
  v_with_credit integer;
  v_need integer;
  v_lines jsonb;
  v_line_count integer;
  v_total bigint;
  v_bought bigint;
  v_request_id uuid;
  v_booking_id uuid;
  v_pack_id uuid;
  v_confirmed integer := 0;
  v_pending integer := 0;
  v_i integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_session_ids is null or cardinality(p_session_ids) = 0
     or cardinality(p_session_ids) > c_max_sessions
     or cardinality(p_session_ids) <> (select count(distinct x) from unnest(p_session_ids) x) then
    raise exception 'invalid_sessions' using errcode = 'P0001';
  end if;

  -- Los locks de sesión van en orden de id: dos pedidos cruzados no se traban entre sí.
  select array_agg(s order by s.id) into v_sessions
  from (select * from public.class_session s where s.id = any(p_session_ids) for update) s;
  if v_sessions is null or cardinality(v_sessions) <> cardinality(p_session_ids) then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  v_business_id := v_sessions[1].business_id;
  if exists (select 1 from unnest(v_sessions) s where s.business_id <> v_business_id) then
    raise exception 'invalid_sessions' using errcode = 'P0001';
  end if;

  perform public.ensure_student_membership(v_business_id);
  select m.status into v_member_status from public.membership m
  where m.business_id = v_business_id and m.user_id = v_uid for update;
  if v_member_status is distinct from 'active' then
    raise exception 'membership_blocked' using errcode = 'P0001';
  end if;
  select b.requires_validation into v_validates from public.business b where b.id = v_business_id;

  foreach v_session in array v_sessions loop
    if v_session.status = 'cancelled' then
      raise exception 'session_cancelled' using errcode = 'P0001';
    end if;
    if v_session.starts_at <= now() then
      raise exception 'session_past' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.booking bk
      where bk.session_id = v_session.id and bk.user_id = v_uid and bk.status <> 'cancelled'
    ) then
      raise exception 'already_booked' using errcode = 'P0001';
    end if;
    if (select coalesce(sum(bk.seats), 0) from public.booking bk
        where bk.session_id = v_session.id and bk.status <> 'cancelled') >= v_session.capacity then
      raise exception 'session_full' using errcode = 'P0001';
    end if;
  end loop;

  select coalesce(sum(pb.balance), 0) into v_credits
  from (
    select (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) as balance
    from public.credit_pack p
    where p.business_id = v_business_id and p.user_id = v_uid and p.expires_at > now()
  ) pb
  where pb.balance > 0;
  v_with_credit := least(v_credits, cardinality(v_sessions));
  v_need := cardinality(v_sessions) - v_with_credit;

  -- Lo que compra: precios vigentes del comercio, leídos acá (nunca los manda el cliente).
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then
    raise exception 'invalid_lines' using errcode = 'P0001';
  end if;
  v_line_count := jsonb_array_length(p_lines);
  if v_need = 0 and v_line_count > 0 then
    raise exception 'payment_not_needed' using errcode = 'P0001';
  end if;
  if v_need > 0 then
    if v_line_count = 0 then
      raise exception 'payment_required' using errcode = 'P0001';
    end if;
    select jsonb_agg(jsonb_build_object(
             'option_id', o.id, 'kind', o.kind, 'quantity', o.quantity, 'price_ars', o.price_ars,
             'validity_days', coalesce(o.validity_days, c_single_days), 'count', c.count,
             'name', o.name, 'people_per_class', o.people_per_class)),
           sum(o.price_ars::bigint * c.count), sum(o.quantity::bigint * c.count)
      into v_lines, v_total, v_bought
    from jsonb_to_recordset(p_lines) as c (option_id uuid, count integer)
    join public.price_option o
      on o.id = c.option_id and o.business_id = v_business_id and o.active
    where c.count between 1 and 100;
    if v_lines is null or jsonb_array_length(v_lines) <> v_line_count
       or v_total > 1000000000 or v_bought < v_need then
      raise exception 'invalid_lines' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.payment_info pi where pi.business_id = v_business_id) then
      raise exception 'payment_info_missing' using errcode = 'P0001';
    end if;
    insert into public.payment_request (business_id, user_id, total_ars, lines)
    values (v_business_id, v_uid, v_total::integer, v_lines)
    returning id into v_request_id;
  end if;

  -- Las clases más cercanas usan los créditos: las que no, esperan el pago (y a esas les tiene
  -- que dar el tiempo de pagar: igual que antes, no se reserva sin crédito a menos de 2 h).
  for v_session in select * from unnest(v_sessions) s order by s.starts_at, s.id loop
    v_i := v_i + 1;
    if v_i <= v_with_credit and v_validates then
      if v_session.starts_at <= now() + interval '2 hours' then
        raise exception 'validation_too_late' using errcode = 'P0001';
      end if;
      insert into public.booking (business_id, session_id, user_id, status)
      values (v_business_id, v_session.id, v_uid, 'pending')
      returning id into v_booking_id;
      insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
      values (v_business_id, 'pending_booking', v_booking_id, v_uid, v_session.id);
      v_pending := v_pending + 1;
    elsif v_i <= v_with_credit then
      v_pack_id := public.next_usable_pack(v_business_id, v_uid);
      insert into public.booking (business_id, session_id, user_id, status)
      values (v_business_id, v_session.id, v_uid, 'confirmed')
      returning id into v_booking_id;
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
      values (v_business_id, v_uid, v_pack_id, v_booking_id, -1, 'booking', v_uid);
      v_confirmed := v_confirmed + 1;
    else
      if v_session.starts_at <= now() + interval '2 hours' then
        raise exception 'no_credits_too_late' using errcode = 'P0001';
      end if;
      insert into public.booking (business_id, session_id, user_id, status, payment_request_id)
      values (v_business_id, v_session.id, v_uid, 'pending', v_request_id)
      returning id into v_booking_id;
      insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
      values (v_business_id, 'pending_booking', v_booking_id, v_uid, v_session.id);
      v_pending := v_pending + 1;
    end if;
  end loop;

  return query select v_request_id, v_confirmed, v_pending;
end $$;
