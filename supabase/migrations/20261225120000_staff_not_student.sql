-- Un profe puede ser alumno de cualquier comercio MENOS de los propios (dueño o staff).
-- book_session / join_business ya lo frenan vía ensure_student_membership; acá se cierra
-- la última puerta (el insert directo del staff) y se limpia lo que haya quedado.

-- ---------------------------------------------------------------- limpieza
-- Membresías de alumno en un comercio propio (quedaron de pruebas): se borran junto con sus
-- reservas, créditos y pedidos de pago (cascade), porque no tienen sentido sin ser alumno.
delete from public.membership m
where exists (select 1 from public.business b where b.id = m.business_id and b.owner_id = m.user_id)
   or exists (select 1 from public.instructor i where i.business_id = m.business_id and i.user_id = m.user_id);

-- ---------------------------------------------------------------- regla en la base
create function public.forbid_staff_membership()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from public.business b where b.id = new.business_id and b.owner_id = new.user_id)
     or exists (select 1 from public.instructor i
                where i.business_id = new.business_id and i.user_id = new.user_id) then
    raise exception 'staff_cannot_book' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger membership_not_staff before insert or update of business_id, user_id
  on public.membership for each row execute function public.forbid_staff_membership();

-- ---------------------------------------------------------------- Explorar
-- Los comercios propios no aparecen en Explorar (is_business_staff mira al usuario logueado).
create or replace function public.list_public_businesses(
  p_query text default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  slug text,
  name text,
  description text,
  address text,
  upcoming_classes integer
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days')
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

-- ---------------------------------------------------------------- link/QR
-- Suma `is_staff`: la página del comercio sabe si quien mira es el dueño o staff (vista previa).
drop function public.get_public_business(text);
create function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text, is_staff boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.name, b.address, b.contact_phone, b.description, b.logo_path,
         public.is_business_staff(b.id)
  from public.business b where b.slug = p_slug;
$$;

revoke all on function public.forbid_staff_membership(), public.list_public_businesses(text, integer, integer),
  public.get_public_business(text) from public, anon, authenticated;
grant execute on function public.list_public_businesses(text, integer, integer),
  public.get_public_business(text) to anon, authenticated;
