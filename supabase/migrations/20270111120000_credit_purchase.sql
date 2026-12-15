-- Comprar créditos sin reservar: el alumno paga un pack (o una clase suelta) cuando quiera, aunque
-- le queden créditos. Es un pedido de pago (payment_request) sin reservas: el profe lo confirma
-- en Solicitudes y se cargan los créditos con su vencimiento (contado desde la confirmación).
--
-- * payment_request.purchase_only marca esos pedidos. Un pedido común deja de estar abierto
--   cuando sus reservas pendientes se liberan (regla de 2 h); uno de solo compra no tiene
--   reservas, así que esa regla ni lo toca y sigue abierto hasta que el profe lo resuelva.
-- * Un solo pedido de compra pendiente por alumno y comercio: evita pagar dos veces.

alter table public.payment_request add column purchase_only boolean not null default false;

-- ---------------------------------------------------------------- crear la compra
-- Errores (message): not authenticated, business_not_found, staff_cannot_book,
-- membership_blocked, profile_required, member_limit_reached, invalid_lines,
-- payment_info_missing, purchase_pending. Cualquier error deshace todo.
create function public.create_credit_purchase(p_slug text, p_option_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  -- La clase suelta no tiene vencimiento propio: igual que en create_payment_request.
  c_single_days constant integer := 30;
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_option public.price_option;
  v_request_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select b.id into v_business_id from public.business b where b.slug = p_slug;
  if v_business_id is null then
    raise exception 'business_not_found' using errcode = 'P0002';
  end if;

  -- Comprar suma al alumno al comercio (sin pasos previos); el staff no es alumno de lo suyo.
  perform public.ensure_student_membership(v_business_id);
  perform 1 from public.membership m
  where m.business_id = v_business_id and m.user_id = v_uid and m.status = 'active' for update;
  if not found then
    raise exception 'membership_blocked' using errcode = 'P0001';
  end if;

  select * into v_option from public.price_option o
  where o.id = p_option_id and o.business_id = v_business_id and o.active;
  if not found then
    raise exception 'invalid_lines' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.payment_info pi where pi.business_id = v_business_id) then
    raise exception 'payment_info_missing' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payment_request r
             where r.business_id = v_business_id and r.user_id = v_uid
               and r.purchase_only and r.status = 'pending') then
    raise exception 'purchase_pending' using errcode = 'P0001';
  end if;

  insert into public.payment_request (business_id, user_id, total_ars, lines, purchase_only)
  values (v_business_id, v_uid, v_option.price_ars,
          jsonb_build_array(jsonb_build_object(
            'option_id', v_option.id, 'kind', v_option.kind, 'quantity', v_option.quantity,
            'price_ars', v_option.price_ars,
            'validity_days', coalesce(v_option.validity_days, c_single_days), 'count', 1,
            'name', v_option.name, 'people_per_class', v_option.people_per_class)),
          true)
  returning id into v_request_id;
  return v_request_id;
end $$;

-- ---------------------------------------------------------------- lo que ve el alumno
-- Igual que antes, pero un pedido de solo compra está abierto mientras esté pendiente.
create or replace function public.get_my_payment_requests(p_slug text)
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
    and (r.purchase_only
         or exists (select 1 from public.booking bk where bk.payment_request_id = r.id and bk.status = 'pending'))
  order by r.created_at desc;
$$;

-- "Mis comercios": si el comercio tiene precios cargados (para ofrecer "Comprar").
drop function public.get_my_businesses();
create function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer,
  has_prices boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.slug, b.name,
         coalesce((
           select sum(l.delta) from public.credit_pack p
           join public.credit_ledger l on l.pack_id = p.id
           where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
         ), 0)::integer,
         (select count(*) from public.booking bk
          join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
          where bk.business_id = b.id and bk.user_id = m.user_id
            and bk.status in ('pending', 'confirmed')
            and s.status = 'scheduled' and s.starts_at > now())::integer,
         exists (select 1 from public.price_option o where o.business_id = b.id and o.active)
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
revoke all on function public.get_my_businesses() from public, anon, authenticated;
grant execute on function public.get_my_businesses() to authenticated;

-- ---------------------------------------------------------------- lo que ve el profe
-- Igual que antes; un pedido de solo compra aparece sin clases (bookings null).
drop function public.get_pending_payment_requests(uuid);
create function public.get_pending_payment_requests(p_business_id uuid)
returns table (
  request_id uuid, user_id uuid, full_name text, avatar_path text, total_ars integer,
  lines jsonb, bookings jsonb, requested_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select r.id, r.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, r.total_ars, r.lines,
         (select jsonb_agg(jsonb_build_object('booking_id', bk.id, 'title', s.title, 'starts_at', s.starts_at)
                           order by s.starts_at)
          from public.booking bk join public.class_session s on s.id = bk.session_id
          where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now()),
         r.created_at
  from public.payment_request r
  join public.membership m on m.business_id = r.business_id and m.user_id = r.user_id
  left join public.profile pr on pr.user_id = r.user_id
  where r.business_id = p_business_id and r.status = 'pending'
    and (r.purchase_only
         or exists (select 1 from public.booking bk join public.class_session s on s.id = bk.session_id
                    where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now()))
  order by r.created_at;
end $$;
revoke all on function public.get_pending_payment_requests(uuid) from public, anon, authenticated;
grant execute on function public.get_pending_payment_requests(uuid) to authenticated;

-- Confirmar: igual que antes, pero un pedido de solo compra no tiene reservas que esperar.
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
begin
  select * into v_request from public.payment_request r where r.id = p_request_id for update;
  if not found then
    raise exception 'request_not_found' using errcode = 'P0002';
  end if;
  v_uid := public.assert_staff(v_request.business_id);
  if v_request.status <> 'pending' then
    raise exception 'not_pending' using errcode = 'P0001';
  end if;
  if not v_request.purchase_only and not exists (
       select 1 from public.booking bk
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
    end if;
  end loop;

  update public.payment_request set status = 'confirmed', resolved_at = now() where id = p_request_id;
  update public.staff_notification set read_at = coalesce(read_at, now())
  where booking_id in (select bk.id from public.booking bk where bk.payment_request_id = p_request_id);
end $$;

revoke all on function public.create_credit_purchase(text, uuid) from public, anon, authenticated;
grant execute on function public.create_credit_purchase(text, uuid) to authenticated;
