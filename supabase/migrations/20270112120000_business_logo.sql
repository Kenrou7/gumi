-- Logo del comercio. El archivo vive en Storage (bucket "business-logos", carpeta = id del
-- comercio) y el comercio guarda la ruta; cada subida usa un nombre nuevo (sin caché vieja).
-- Lectura pública (el logo se ve sin sesión; las rutas llevan un id imposible de adivinar y no
-- hay listado); escribir, cambiar y borrar es solo del staff de ese comercio.

alter table public.business
  add constraint business_logo_path_format
    check (logo_path is null or (length(logo_path) <= 100
      and logo_path ~ '^[0-9a-f-]{36}/[0-9]+\.jpg$'
      and split_part(logo_path, '/', 1) = id::text));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('business-logos', 'business-logos', true, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];

-- La carpeta tiene que ser un uuid antes de castear (un nombre raro no debe romper la política).
create function public.is_logo_folder_staff(p_object_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select split_part(p_object_name, '/', 1) ~ '^[0-9a-f-]{36}$'
     and public.is_business_staff(split_part(p_object_name, '/', 1)::uuid);
$$;
revoke all on function public.is_logo_folder_staff(text) from public, anon;
grant execute on function public.is_logo_folder_staff(text) to authenticated;

create policy business_logos_select_staff on storage.objects for select to authenticated
  using (bucket_id = 'business-logos' and public.is_logo_folder_staff(name));
create policy business_logos_insert_staff on storage.objects for insert to authenticated
  with check (bucket_id = 'business-logos' and public.is_logo_folder_staff(name));
create policy business_logos_update_staff on storage.objects for update to authenticated
  using (bucket_id = 'business-logos' and public.is_logo_folder_staff(name))
  with check (bucket_id = 'business-logos' and public.is_logo_folder_staff(name));
create policy business_logos_delete_staff on storage.objects for delete to authenticated
  using (bucket_id = 'business-logos' and public.is_logo_folder_staff(name));

-- ------------------------------------------------ dónde se ve el comercio: suma logo_path
drop function public.list_public_businesses(text, integer, integer);
create function public.list_public_businesses(
  p_query text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  slug text,
  name text,
  description text,
  address text,
  upcoming_classes integer,
  logo_path text
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path
  from public.business b
  where b.listed_in_explore
    and not public.is_business_staff(b.id)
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

drop function public.get_my_businesses();
create function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer,
  has_prices boolean,
  logo_path text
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
         b.logo_path
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
revoke all on function public.get_my_businesses() from public, anon, authenticated;
grant execute on function public.get_my_businesses() to authenticated;
