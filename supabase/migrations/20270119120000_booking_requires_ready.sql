-- Reservas solo con precios y datos de cobro cargados (carta iIaCHM3i).
-- Un comercio "listo" tiene al menos un precio activo (clase suelta o pack) y alias/CBU cargado.
-- Quien no tiene créditos solo ve y reserva en comercios listos; quien ya tiene créditos sigue
-- reservando con ellos aunque el comercio deje de estar listo. Las reservas pendientes que ya
-- existen no se tocan.

create function public.business_booking_ready(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.price_option o
                 where o.business_id = p_business_id and o.active)
     and exists (select 1 from public.payment_info pi where pi.business_id = p_business_id);
$$;
revoke all on function public.business_booking_ready(uuid) from public, anon, authenticated;

-- Comercio listo, o la persona tiene un crédito vigente ahí. Sin sesión (null): solo listo.
create function public.student_can_book(p_business_id uuid, p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.business_booking_ready(p_business_id)
      or (p_user_id is not null and public.next_usable_pack(p_business_id, p_user_id) is not null);
$$;
revoke all on function public.student_can_book(uuid, uuid) from public, anon, authenticated;

-- Regla en la base: una reserva que espera pago (pendiente) exige comercio listo. Las confirmadas
-- con créditos pasan siempre. Cubre book_session y create_payment_request.
create function public.forbid_pending_booking_when_not_ready()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' and not public.business_booking_ready(new.business_id) then
    raise exception 'business_not_ready' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.forbid_pending_booking_when_not_ready() from public, anon, authenticated;
create trigger booking_forbid_pending_when_not_ready before insert on public.booking
  for each row execute function public.forbid_pending_booking_when_not_ready();

-- ---------------------------------------------------------------- Explorar
create or replace function public.list_public_businesses(
  p_query text default null, p_limit integer default 20, p_offset integer default 0
)
returns table (
  slug text, name text, description text, address text, upcoming_classes integer, logo_path text
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path
  from public.business b
  where b.listed_in_explore and b.paused_at is null
    and not public.is_business_staff(b.id)
    and public.business_booking_ready(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
    and (
      nullif(btrim(p_query), '') is null
      or strpos(public.search_key(b.name), public.search_key(btrim(p_query))) > 0
      or strpos(public.search_key(b.address), public.search_key(btrim(p_query))) > 0
    )
  order by b.name, b.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

-- ---------------------------------------------------------------- página por link directo
-- bookings_open: el staff, o un comercio listo, o quien ya tiene créditos. Si es false la página
-- dice "todavía no abrió las reservas" y no muestra clases.
drop function public.get_public_business(text);
create function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text,
  is_staff boolean, is_paused boolean, bookings_open boolean
)
language sql stable security definer set search_path = ''
as $$
  select case when v.open then b.name end,
         case when v.open then b.address end,
         case when v.open then b.contact_phone end,
         case when v.open then b.description end,
         case when v.open then b.logo_path end,
         case when v.open then v.staff else false end,
         not v.open,
         v.open and (v.staff or public.student_can_book(b.id, (select auth.uid())))
  from public.business b
  cross join lateral (
    select public.is_business_staff(b.id) as staff,
           (b.paused_at is null or public.is_business_staff(b.id)) as open
  ) v
  where b.slug = p_slug;
$$;
revoke all on function public.get_public_business(text) from public;
grant execute on function public.get_public_business(text) to anon, authenticated;

-- ---------------------------------------------------------------- clases de la página pública
-- Igual que antes; sin comercio listo (y sin créditos) no devuelve clases.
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
  if v_business_id is null
     or not (public.is_business_staff(v_business_id)
             or public.student_can_book(v_business_id, v_uid)) then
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
