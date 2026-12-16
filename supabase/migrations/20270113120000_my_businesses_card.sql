-- Mis comercios: la tarjeta muestra la dirección y el vencimiento más próximo de los créditos.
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
  next_expiry timestamptz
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
         -- Solo packs que todavía tienen créditos: uno agotado no vence "algo".
         (select min(p.expires_at) from public.credit_pack p
          where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
            and (select coalesce(sum(l.delta), 0) from public.credit_ledger l
                 where l.pack_id = p.id) > 0)
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
revoke all on function public.get_my_businesses() from public, anon, authenticated;
grant execute on function public.get_my_businesses() to authenticated;
