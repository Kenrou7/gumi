-- Un comercio pausado no se encuentra del lado alumno (carta vybWtm5U): ni en Mis comercios (y por
-- eso tampoco en Mis turnos), ni en los avisos. Los créditos no se tocan: al reactivar vuelve todo.
-- La página por link directo avisa "pausado" sin devolver ningún otro dato del comercio.

-- ---------------------------------------------------------------- Mis comercios
-- Igual que la versión de 20270113120000, más el filtro de pausados.
create or replace function public.get_my_businesses()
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
         (select min(p.expires_at) from public.credit_pack p
          where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
            and (select coalesce(sum(l.delta), 0) from public.credit_ledger l
                 where l.pack_id = p.id) > 0)
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and b.paused_at is null
    and not public.is_business_staff(b.id)
  order by b.name;
$$;

-- ---------------------------------------------------------------- página por link directo
-- Pausado y sin ser del staff: una sola fila con is_paused = true y todo lo demás vacío.
drop function public.get_public_business(text);
create function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text,
  is_staff boolean, is_paused boolean
)
language sql stable security definer set search_path = ''
as $$
  select case when v.open then b.name end,
         case when v.open then b.address end,
         case when v.open then b.contact_phone end,
         case when v.open then b.description end,
         case when v.open then b.logo_path end,
         case when v.open then v.staff else false end,
         not v.open
  from public.business b
  cross join lateral (
    select public.is_business_staff(b.id) as staff,
           (b.paused_at is null or public.is_business_staff(b.id)) as open
  ) v
  where b.slug = p_slug;
$$;
revoke all on function public.get_public_business(text) from public;
grant execute on function public.get_public_business(text) to anon, authenticated;

-- ---------------------------------------------------------------- avisos
-- Los avisos de un comercio pausado se esconden a quien no es del staff (el link llevaría a la
-- página de "pausado"); el profe sigue viendo los suyos.
create or replace function public.get_my_notifications(p_limit integer default 50)
returns table (
  id uuid, kind public.notification_kind, business_id uuid, business_name text,
  session_id uuid, session_title text, session_starts_at timestamptz,
  booking_id uuid, actor_name text, data jsonb, read_at timestamptz, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.kind, n.business_id, b.name, n.session_id, s.title, s.starts_at, n.booking_id,
         case when n.kind in ('new_request', 'student_cancelled') then p.full_name end,
         n.data, n.read_at, n.created_at
  from public.notification n
  join public.business b on b.id = n.business_id
  left join public.class_session s on s.id = n.session_id
  left join public.booking bk on bk.id = n.booking_id
  left join public.profile p on p.user_id = bk.user_id
  where n.user_id = (select auth.uid())
    and (b.paused_at is null or public.is_business_staff(b.id))
  order by n.created_at desc, n.id
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

create or replace function public.get_unread_notification_count()
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.notification n
  join public.business b on b.id = n.business_id
  where n.user_id = (select auth.uid()) and n.read_at is null
    and (b.paused_at is null or public.is_business_staff(b.id));
$$;
