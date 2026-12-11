-- Reservar con pago por transferencia. El alumno elige una o varias clases y las packs/clases
-- sueltas que paga; las reservas que no cubren sus créditos quedan pendientes (con el lugar
-- guardado) atadas a un pedido de pago. El profe confirma el pago en la app: carga los
-- créditos comprados y confirma las reservas, todo en una transacción.
--
-- El monto se calcula acá con los precios vigentes y queda guardado en el pedido: si el profe
-- cambia precios después, no cambia lo que el alumno tiene que pagar. La combinación "más
-- barata" la arma la app (funciones puras); el servidor solo exige que lo elegido alcance.
-- La regla de liberar pendientes 2 h antes (release_stale_pending_bookings) sigue igual: las
-- reservas del pedido son reservas pendientes comunes.

create type public.payment_request_status as enum ('pending', 'confirmed', 'rejected');

create table public.payment_request (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  user_id uuid not null,
  status public.payment_request_status not null default 'pending',
  total_ars integer not null check (total_ars > 0),
  -- Foto de lo comprado: [{option_id, kind, quantity, price_ars, validity_days, count}].
  lines jsonb not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (id, business_id),
  foreign key (business_id, user_id)
    references public.membership (business_id, user_id) on delete cascade
);
create index payment_request_inbox_idx on public.payment_request (business_id, status, created_at);

alter table public.booking add column payment_request_id uuid
  references public.payment_request (id) on delete set null;
create index booking_payment_request_idx on public.booking (payment_request_id)
  where payment_request_id is not null;

-- Solo se escribe por RPC; el profe y el dueño del pedido lo pueden leer.
alter table public.payment_request enable row level security;
revoke all on public.payment_request from anon, authenticated;
grant select on public.payment_request to authenticated;
create policy payment_request_select on public.payment_request for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));

-- ---------------------------------------------------------------- crear el pedido
-- Reserva varias clases de un mismo comercio. Los créditos vigentes se usan primero (en las
-- clases más cercanas); las demás quedan pendientes y exigen comprar lo que falta con p_lines
-- ([{option_id, count}] de price_option activos del comercio). Devuelve el pedido (null si los
-- créditos alcanzaron para todo) y cuántas reservas quedaron confirmadas / pendientes.
-- Errores: invalid_sessions, session_not_found, staff_cannot_book, membership_blocked,
-- profile_required, member_limit_reached, session_cancelled, session_past, already_booked,
-- session_full, no_credits_too_late, invalid_lines, payment_not_needed, payment_required,
-- payment_info_missing. Cualquier error deshace todo.
create function public.create_payment_request(p_session_ids uuid[], p_lines jsonb default '[]')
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
    if (select count(*) from public.booking bk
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
             'validity_days', coalesce(o.validity_days, c_single_days), 'count', c.count)),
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

-- ---------------------------------------------------------------- lo que ve el alumno
-- Pedidos de pago abiertos del alumno en un comercio (por slug), del más nuevo al más viejo,
-- con lo que necesita para pagar: alias, titular y celular del profe. Un pedido sin reservas
-- pendientes (se liberaron o las canceló) ya no está abierto.
create function public.get_my_payment_requests(p_slug text)
returns table (
  request_id uuid, total_ars integer, lines jsonb, sessions jsonb, student_name text,
  payment_key text, holder_name text, whatsapp text, instructions text
)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.total_ars, r.lines,
         (select jsonb_agg(jsonb_build_object('title', s.title, 'starts_at', s.starts_at) order by s.starts_at)
          from public.booking bk join public.class_session s on s.id = bk.session_id
          where bk.payment_request_id = r.id and bk.status = 'pending'),
         m.full_name, pi.payment_key, pi.holder_name, pi.whatsapp, pi.instructions
  from public.payment_request r
  join public.business b on b.id = r.business_id
  join public.membership m on m.business_id = r.business_id and m.user_id = r.user_id
  join public.payment_info pi on pi.business_id = r.business_id
  where b.slug = p_slug and r.user_id = (select auth.uid()) and r.status = 'pending'
    and exists (select 1 from public.booking bk where bk.payment_request_id = r.id and bk.status = 'pending')
  order by r.created_at desc;
$$;

-- ---------------------------------------------------------------- lo que ve el profe
-- Pedidos esperando pago con sus reservas pendientes (de clases que todavía no empezaron).
create function public.get_pending_payment_requests(p_business_id uuid)
returns table (
  request_id uuid, user_id uuid, full_name text, total_ars integer, lines jsonb,
  bookings jsonb, requested_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select r.id, r.user_id, m.full_name, r.total_ars, r.lines,
         (select jsonb_agg(jsonb_build_object('booking_id', bk.id, 'title', s.title, 'starts_at', s.starts_at)
                           order by s.starts_at)
          from public.booking bk join public.class_session s on s.id = bk.session_id
          where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now()),
         r.created_at
  from public.payment_request r
  join public.membership m on m.business_id = r.business_id and m.user_id = r.user_id
  where r.business_id = p_business_id and r.status = 'pending'
    and exists (select 1 from public.booking bk join public.class_session s on s.id = bk.session_id
                where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now())
  order by r.created_at;
end $$;

-- Confirma el pago: carga los créditos comprados (cada pack con su vencimiento) y confirma las
-- reservas pendientes que sigan vigentes, descontando 1 crédito por cada una. Las clases que ya
-- empezaron o se cancelaron mientras tanto se liberan; los créditos quedan igual cargados.
-- Errores: request_not_found, not_pending, nothing_pending.
create function public.confirm_payment_request(p_request_id uuid)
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
           generate_series(1, (l ->> 'count')::integer) as n
    from jsonb_array_elements(v_request.lines) l
  loop
    perform public.grant_pack(v_request.business_id, v_request.user_id, v_line.quantity, v_line.days,
                              'pack_load', 'Pago confirmado por el profe', v_uid);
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

-- Rechaza el pedido: libera los lugares de sus reservas pendientes (nada se cargó ni se cobró).
create function public.reject_payment_request(p_request_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_request public.payment_request;
begin
  select * into v_request from public.payment_request r where r.id = p_request_id for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  perform public.assert_staff(v_request.business_id);
  if v_request.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  update public.booking set status = 'cancelled', cancelled_at = now()
  where payment_request_id = p_request_id and status = 'pending';
  update public.payment_request set status = 'rejected', resolved_at = now() where id = p_request_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id in (select bk.id from public.booking bk where bk.payment_request_id = p_request_id);
end $$;

-- ---------------------------------------------------------------- aprobar/rechazar sueltas
-- Una reserva de un pedido de pago se resuelve con el pedido entero (monto y créditos van
-- juntos): aprobarla o rechazarla suelta dejaría el pago sin cuadrar.
create or replace function public.approve_pending_booking(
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
                            'pack_load', 'Pack cargado al aprobar la solicitud', v_uid);
  v_pack_id := public.next_usable_pack(v_booking.business_id, v_booking.user_id);

  insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
  values (v_booking.business_id, v_booking.user_id, v_pack_id, p_booking_id, -1, 'booking', v_uid);
  update public.booking set status = 'confirmed' where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

create or replace function public.reject_pending_booking(p_booking_id uuid)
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
  if v_booking.payment_request_id is not null then
    raise exception 'has_payment_request' using errcode = 'P0001';
  end if;
  update public.booking set status = 'cancelled', cancelled_at = now() where id = p_booking_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id = p_booking_id;
end $$;

-- La bandeja de solicitudes sueltas deja afuera las que viven dentro de un pedido de pago.
create or replace function public.get_pending_requests(p_business_id uuid)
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
    and bk.payment_request_id is null
  order by s.starts_at, bk.created_at;
end $$;

revoke all on function public.create_payment_request(uuid[], jsonb), public.get_my_payment_requests(text),
  public.get_pending_payment_requests(uuid), public.confirm_payment_request(uuid),
  public.reject_payment_request(uuid) from public, anon, authenticated;
grant execute on function public.create_payment_request(uuid[], jsonb), public.get_my_payment_requests(text),
  public.get_pending_payment_requests(uuid), public.confirm_payment_request(uuid),
  public.reject_payment_request(uuid) to authenticated;
