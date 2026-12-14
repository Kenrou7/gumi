-- Packs para varias personas (pack de pareja): uno reserva por los dos, el acompañante no
-- necesita cuenta.
--
-- * price_option.people_per_class (1 por defecto): cuántas personas entran por clase con un
--   crédito de ese pack. Más de 1 cuenta como pack especial (se elige a mano, no entra en el
--   total automático).
-- * credit_pack.people_per_class: copia al comprar/cargar el pack (el precio puede cambiar
--   después, lo comprado no).
-- * booking.seats (lugares que ocupa) y booking.companion_name (texto libre, opcional).
-- * El cupo cuenta lugares, no reservas. Un crédito = una reserva, vaya 1 o más personas:
--   si va una sola persona con un pack de pareja el crédito se gasta igual (decisión de Dani,
--   a confirmar con la profe).
-- * Cancelar libera todos los lugares y devuelve 1 crédito (cancel_booking no cambia: el
--   lugar se libera porque la reserva deja de contar).

-- ---------------------------------------------------------------- columnas
alter table public.price_option
  add column people_per_class integer not null default 1
    check (people_per_class between 1 and 10);

-- Una columna generada no se puede modificar: se rehace con la condición nueva.
alter table public.price_option drop column is_special;
alter table public.price_option
  add column is_special boolean generated always as (conditions is not null or people_per_class > 1) stored;

-- Un pack de varias personas por una sola clase/pack suelto no tiene sentido: solo packs.
alter table public.price_option
  add constraint price_option_people_pack_only check (kind = 'pack' or people_per_class = 1);

grant update (people_per_class) on public.price_option to authenticated;

alter table public.credit_pack
  add column people_per_class integer not null default 1
    check (people_per_class between 1 and 10);

alter table public.booking
  add column seats integer not null default 1 check (seats between 1 and 10),
  add column companion_name text
    check (companion_name is null or (btrim(companion_name) <> '' and char_length(companion_name) <= 60)),
  add constraint booking_companion_needs_seats check (companion_name is null or seats > 1);

-- ---------------------------------------------------------------- precios públicos
drop function public.get_public_prices(text);
create function public.get_public_prices(p_slug text)
returns table (id uuid, kind public.price_kind, quantity integer, price_ars integer,
               validity_days integer, name text, conditions text, is_special boolean,
               people_per_class integer)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.kind, o.quantity, o.price_ars, o.validity_days, o.name, o.conditions, o.is_special,
         o.people_per_class
  from public.price_option o join public.business b on b.id = o.business_id
  where b.slug = p_slug and o.active
  order by (o.kind = 'pack'), o.position, o.quantity;
$$;
revoke all on function public.get_public_prices(text) from public, anon, authenticated;
grant execute on function public.get_public_prices(text) to anon, authenticated;

-- ---------------------------------------------------------------- créditos
drop function public.grant_pack(uuid, uuid, integer, integer, public.ledger_reason, text, uuid);
create function public.grant_pack(
  p_business_id uuid, p_user_id uuid, p_quantity integer, p_days integer,
  p_reason public.ledger_reason, p_note text, p_by uuid, p_people integer default 1
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_pack_id uuid;
begin
  insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by, people_per_class)
  values (p_business_id, p_user_id, p_quantity, now() + make_interval(days => p_days), p_by, p_people)
  returning id into v_pack_id;
  insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, note, created_by)
  values (p_business_id, p_user_id, v_pack_id, p_quantity, p_reason, p_note, p_by);
  return v_pack_id;
end $$;

-- Pack vigente que vence primero, con saldo y lugar para al menos p_people personas.
drop function public.next_usable_pack(uuid, uuid);
create function public.next_usable_pack(p_business_id uuid, p_user_id uuid, p_people integer default 1)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
  from public.credit_pack p
  where p.business_id = p_business_id and p.user_id = p_user_id and p.expires_at > now()
    and p.people_per_class >= p_people
    and (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) > 0
  order by p.expires_at, p.created_at
  limit 1;
$$;

-- ---------------------------------------------------------------- reservar
-- Igual que antes, con lugares: p_seats personas (1 a 10; más de 1 exige un crédito de un
-- pack para tantas personas) y el nombre del acompañante, opcional.
-- Errores (message): los de antes + invalid_seats, no_pack_for_seats.
drop function public.book_session(uuid);
create function public.book_session(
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
  v_status := case when v_pack_id is null then 'pending' else 'confirmed' end;

  insert into public.booking (business_id, session_id, user_id, status, seats, companion_name)
  values (v_session.business_id, p_session_id, v_uid, v_status, p_seats, v_companion)
  returning id into v_booking_id;

  if v_pack_id is not null then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
    values (v_session.business_id, v_uid, v_pack_id, v_booking_id, -1, 'booking', v_uid);
  else
    insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
    values (v_session.business_id, 'pending_booking', v_booking_id, v_uid, p_session_id);
  end if;

  return query select v_booking_id, v_status;
end $$;

-- ---------------------------------------------------------------- pedido de pago
-- Igual que antes: las reservas del pedido ocupan 1 lugar (el cupo cuenta lugares) y la foto
-- de lo comprado suma el nombre y las personas por clase del pack.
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
    if v_i <= v_with_credit then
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

-- Al confirmar el pago, cada pack se carga con las personas por clase que tenía al comprarlo.
create or replace function public.confirm_payment_request(p_request_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid;
  v_request public.payment_request;
  v_line record;
  v_booking record;
  v_pack_id uuid;
  v_confirmed integer := 0;
begin
  select * into v_request from public.payment_request r where r.id = p_request_id for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  v_uid := public.assert_staff(v_request.business_id);
  if v_request.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.booking bk
                 where bk.payment_request_id = p_request_id and bk.status = 'pending') then
    raise exception 'nothing_pending' using errcode = 'P0001';
  end if;

  perform 1 from public.membership m
  where m.business_id = v_request.business_id and m.user_id = v_request.user_id for update;

  for v_line in
    select (l ->> 'quantity')::integer as quantity, (l ->> 'validity_days')::integer as days,
           coalesce((l ->> 'people_per_class')::integer, 1) as people,
           generate_series(1, (l ->> 'count')::integer) as n
    from jsonb_array_elements(v_request.lines) l
  loop
    perform public.grant_pack(v_request.business_id, v_request.user_id, v_line.quantity, v_line.days,
                              'pack_load', 'Pago confirmado por el profe', v_uid, v_line.people);
  end loop;

  for v_booking in
    select bk.id, s.starts_at, s.status as session_status
    from public.booking bk join public.class_session s on s.id = bk.session_id
    where bk.payment_request_id = p_request_id and bk.status = 'pending'
    order by s.starts_at
    for update of bk
  loop
    if v_booking.starts_at <= now() or v_booking.session_status = 'cancelled' then
      update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    else
      v_pack_id := public.next_usable_pack(v_request.business_id, v_request.user_id);
      -- No debería pasar (se acaban de cargar los créditos comprados), pero nunca se cobra sin pack.
      if v_pack_id is null then
        raise exception 'insufficient_credits' using errcode = 'P0001';
      end if;
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
      values (v_request.business_id, v_request.user_id, v_pack_id, v_booking.id, -1, 'booking', v_uid);
      update public.booking set status = 'confirmed' where id = v_booking.id;
      v_confirmed := v_confirmed + 1;
    end if;
  end loop;

  update public.payment_request set status = 'confirmed', resolved_at = now() where id = p_request_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id in (select bk.id from public.booking bk where bk.payment_request_id = p_request_id);
end $$;

-- ---------------------------------------------------------------- aprobar una solicitud suelta
-- Igual que antes, con las personas por clase del pack que se carga (1 por defecto). La reserva
-- pendiente sigue ocupando 1 lugar: los lugares extra se reservan después con los créditos.
drop function public.approve_pending_booking(uuid, integer, integer);
create function public.approve_pending_booking(
  p_booking_id uuid, p_quantity integer, p_days integer default 30, p_people integer default 1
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
  if p_people is null or p_people < 1 or p_people > 10 then
    raise exception 'invalid_people' using errcode = 'P0001';
  end if;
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

  perform public.grant_pack(v_booking.business_id, v_booking.user_id, p_quantity, p_days,
                            'pack_load', 'Pack cargado al aprobar la solicitud', v_uid, p_people);
  v_pack_id := public.next_usable_pack(v_booking.business_id, v_booking.user_id);

  insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
  values (v_booking.business_id, v_booking.user_id, v_pack_id, p_booking_id, -1, 'booking', v_uid);
  update public.booking set status = 'confirmed' where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

-- ---------------------------------------------------------------- lo que ve el alumno
-- Lugares libres = cupo menos lugares ocupados (no reservas).
create or replace function public.get_public_schedule(p_slug text)
returns table (
  session_id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  spots_left integer,
  cancelled boolean,
  booked_by_me boolean,
  my_booking_status public.booking_status,
  instructor_name text,
  instructor_avatar_path text
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_business_id uuid;
  v_uid uuid := (select auth.uid());
begin
  select b.id into v_business_id from public.business b where b.slug = p_slug;
  if v_business_id is null then
    return;
  end if;

  if not exists (
    select 1 from public.class_session s
    where s.business_id = v_business_id and s.starts_at > now() + interval '14 days'
  ) then
    perform public.generate_class_sessions(v_business_id);
  end if;

  return query
  select s.id, s.title, s.starts_at, s.ends_at, s.capacity,
         greatest(s.capacity - (
           select coalesce(sum(bk.seats), 0)::int from public.booking bk
           where bk.session_id = s.id and bk.status in ('pending', 'confirmed', 'attended')
         ), 0),
         s.status = 'cancelled',
         mine.status is not null,
         mine.status,
         i.display_name,
         ipr.avatar_path
  from public.class_session s
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  left join public.profile ipr on ipr.user_id = i.user_id
  left join lateral (
    select bk.status from public.booking bk
    where v_uid is not null and bk.session_id = s.id and bk.user_id = v_uid
      and bk.status in ('pending', 'confirmed')
    limit 1
  ) mine on true
  where s.business_id = v_business_id
    and s.starts_at > now()
    and s.starts_at <= now() + interval '14 days'
  order by s.starts_at;
end $$;

-- Sus propias reservas: con cuántos lugares y con quién va.
drop function public.get_my_bookings(text);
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
  cancel_deadline timestamptz,
  instructor_name text,
  instructor_avatar_path text,
  seats integer,
  companion_name text,
  max_seats integer
)
language sql stable security definer set search_path = ''
as $$
  select bk.id, s.id, s.title, s.starts_at, s.ends_at, bk.status, s.status = 'cancelled',
         b.name, coalesce(b.address, ''),
         case when b.cancellation_enabled
              then s.starts_at - make_interval(hours => b.cancellation_hours) end,
         i.display_name, ipr.avatar_path, bk.seats, bk.companion_name,
         -- Hasta cuántas personas deja ir el pack que pagó esta reserva (1 si no lo pagó un pack).
         coalesce((select max(p.people_per_class) from public.credit_ledger l
                   join public.credit_pack p on p.id = l.pack_id
                   where l.booking_id = bk.id and l.delta < 0), 1)::integer
  from public.business b
  join public.booking bk on bk.business_id = b.id
  join public.class_session s on s.id = bk.session_id and s.business_id = b.id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  left join public.profile ipr on ipr.user_id = i.user_id
  where b.slug = p_slug and bk.user_id = (select auth.uid())
  order by s.starts_at desc
  limit 100;
$$;

-- ---------------------------------------------------------------- lo que ve el profe de la clase
-- Solo el profe de esa clase (is_session_instructor) ve quién va y con quién: igual que antes.
drop function public.get_session_roster(uuid);
create function public.get_session_roster(p_session_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, avatar_path text, status public.booking_status,
  credits integer, seats integer, companion_name text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.class_session s where s.id = p_session_id) then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  if not public.is_session_instructor(p_session_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select bk.id, bk.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, bk.status,
         (select coalesce(sum(l.delta), 0)
            from public.credit_pack p
            join public.credit_ledger l on l.pack_id = p.id
           where p.business_id = bk.business_id and p.user_id = bk.user_id
             and p.expires_at > now())::integer,
         bk.seats, bk.companion_name
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  where bk.session_id = p_session_id and bk.status <> 'cancelled'
  order by bk.created_at, bk.id;
end $$;

drop function public.get_sessions_attendees(uuid, uuid[]);
create function public.get_sessions_attendees(p_business_id uuid, p_session_ids uuid[])
returns table (
  session_id uuid, user_id uuid, full_name text, avatar_path text, status public.booking_status,
  seats integer, companion_name text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select bk.session_id, bk.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, bk.status,
         bk.seats, bk.companion_name
  from public.booking bk
  join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  where bk.business_id = p_business_id
    and bk.session_id = any (p_session_ids)
    and bk.status <> 'cancelled'
    and i.user_id = (select auth.uid())
  order by bk.session_id, bk.created_at, bk.id;
end $$;

-- ---------------------------------------------------------------- sumar acompañante
-- Cambia con cuántas personas va el alumno a una reserva confirmada (y con quién): hasta las
-- personas por clase del pack que pagó esa reserva, sin cambiar créditos. Sirve para cualquier
-- camino de reserva (resumen de compra, solicitud aprobada). Tienen que entrar todos los lugares.
-- Errores (message): booking_not_found, not_confirmed, session_past, invalid_seats,
-- seats_not_allowed, session_full.
create function public.set_booking_seats(p_booking_id uuid, p_seats integer, p_companion text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.booking;
  v_session public.class_session;
  v_allowed integer;
  v_companion text := nullif(btrim(coalesce(p_companion, '')), '');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_seats is null or p_seats < 1 or p_seats > 10
     or (v_companion is not null and (p_seats = 1 or char_length(v_companion) > 60)) then
    raise exception 'invalid_seats' using errcode = 'P0001';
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
  if v_booking.status <> 'confirmed' then
    raise exception 'not_confirmed' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() or v_session.status = 'cancelled' then
    raise exception 'session_past' using errcode = 'P0001';
  end if;

  select coalesce(max(p.people_per_class), 1) into v_allowed
  from public.credit_ledger l join public.credit_pack p on p.id = l.pack_id
  where l.booking_id = v_booking.id and l.delta < 0;
  if p_seats > v_allowed then
    raise exception 'seats_not_allowed' using errcode = 'P0001';
  end if;

  if (select coalesce(sum(bk.seats), 0) from public.booking bk
      where bk.session_id = v_session.id and bk.status <> 'cancelled' and bk.id <> v_booking.id)
     + p_seats > v_session.capacity then
    raise exception 'session_full' using errcode = 'P0001';
  end if;

  update public.booking set seats = p_seats, companion_name = v_companion where id = v_booking.id;
end $$;

-- ---------------------------------------------------------------- permisos
revoke all on function
  public.set_booking_seats(uuid, integer, text),
  public.grant_pack(uuid, uuid, integer, integer, public.ledger_reason, text, uuid, integer),
  public.next_usable_pack(uuid, uuid, integer),
  public.book_session(uuid, integer, text),
  public.approve_pending_booking(uuid, integer, integer, integer),
  public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[]),
  public.get_my_bookings(text)
  from public, anon, authenticated;
grant execute on function
  public.set_booking_seats(uuid, integer, text),
  public.book_session(uuid, integer, text),
  public.approve_pending_booking(uuid, integer, integer, integer),
  public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[]),
  public.get_my_bookings(text)
  to authenticated;
