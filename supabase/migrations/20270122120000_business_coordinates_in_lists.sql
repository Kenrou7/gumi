-- Distancia aproximada (carta N3njgPKO): Explorar y Mis comercios devuelven el punto del comercio
-- (el mismo que ya se confirmó para la dirección pública). La distancia se calcula en el
-- dispositivo; la ubicación de quien mira nunca llega a la base.

-- ---------------------------------------------------------------- Explorar
drop function public.list_public_businesses(text, integer, integer);
create function public.list_public_businesses(
  p_query text default null, p_limit integer default 20, p_offset integer default 0
)
returns table (
  slug text, name text, description text, address text, upcoming_classes integer, logo_path text,
  latitude numeric, longitude numeric
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path, b.latitude, b.longitude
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
revoke all on function public.list_public_businesses(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.list_public_businesses(text, integer, integer)
  to anon, authenticated;

-- ---------------------------------------------------------------- Mis comercios
drop function public.get_my_businesses();
create function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer,
  has_prices boolean,
  logo_path text,
  address text,
  next_expiry timestamptz,
  latitude numeric,
  longitude numeric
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
         exists (select 1 from public.price_option o where o.business_id = b.id and o.active),
         b.logo_path,
         b.address,
         (select min(p.expires_at) from public.credit_pack p
          where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
            and (select coalesce(sum(l.delta), 0) from public.credit_ledger l
                 where l.pack_id = p.id) > 0),
         b.latitude, b.longitude
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and b.paused_at is null
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
revoke all on function public.get_my_businesses() from public, anon, authenticated;
grant execute on function public.get_my_businesses() to authenticated;
