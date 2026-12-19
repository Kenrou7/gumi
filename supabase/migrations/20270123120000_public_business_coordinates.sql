-- "Cómo llegar" abre la navegación al punto exacto: la página pública también devuelve las
-- coordenadas (ya son públicas en Explorar). Igual que antes salvo latitude/longitude.
drop function public.get_public_business(text);
create function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text,
  is_staff boolean, is_paused boolean, bookings_open boolean,
  latitude numeric, longitude numeric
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
         v.open and (v.staff or public.student_can_book(b.id, (select auth.uid()))),
         case when v.open then b.latitude end,
         case when v.open then b.longitude end
  from public.business b
  cross join lateral (
    select public.is_business_staff(b.id) as staff,
           (b.paused_at is null or public.is_business_staff(b.id)) as open
  ) v
  where b.slug = p_slug;
$$;
revoke all on function public.get_public_business(text) from public;
grant execute on function public.get_public_business(text) to anon, authenticated;
