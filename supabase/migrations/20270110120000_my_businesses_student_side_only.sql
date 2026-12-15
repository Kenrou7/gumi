-- "Mis comercios" del lado alumno: solo membresías propias (user_id = auth.uid()) y nunca un
-- comercio donde la cuenta es dueña o staff (la regla ya la frena el trigger
-- membership_not_staff; acá queda también en la lectura, por si quedó algo viejo).
create or replace function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer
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
            and s.status = 'scheduled' and s.starts_at > now())::integer
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
