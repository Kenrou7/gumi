-- Explorar: los alumnos encuentran comercios sin tener el link. Cada comercio elige si
-- aparece (por defecto sí); las rutas de primer nivel de la app quedan reservadas como slug.

-- ---------------------------------------------------------------- visibilidad
alter table public.business
  add column listed_in_explore boolean not null default true;
grant update (listed_in_explore) on public.business to authenticated;

-- ---------------------------------------------------------------- slugs reservados
-- Las rutas de primer nivel de la app (src/app): un comercio con ese slug taparía la página.
create function public.is_reserved_slug(p_slug text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_slug = any (array[
    'alumno', 'bienvenida', 'comercio', 'dev', 'explorar', 'ingresar', 'privacidad', 'profe',
    'terminos'
  ]);
$$;

create or replace function public.is_slug_available(p_slug text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not public.is_reserved_slug(p_slug)
     and not exists (select 1 from public.business b where b.slug = p_slug);
$$;

-- La RPC es la única puerta de alta: el chequeo vive acá además de en is_slug_available.
create or replace function public.create_business(
  p_name text,
  p_slug text,
  p_address text default null,
  p_contact_phone text default null,
  p_description text default null,
  p_cancellation_enabled boolean default true
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_display_name text;
  v_free_plan uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if public.is_reserved_slug(p_slug) then
    raise exception 'slug reserved' using errcode = 'P0001';
  end if;
  -- v1: un comercio por dueño.
  if exists (select 1 from public.business b where b.owner_id = v_uid) then
    raise exception 'business already exists' using errcode = 'P0001';
  end if;
  select pr.full_name into v_display_name from public.profile pr where pr.user_id = v_uid;
  if v_display_name is null then
    raise exception 'profile required' using errcode = 'P0001';
  end if;
  select p.id into v_free_plan from public.plan p where p.code = 'free';

  insert into public.business (name, slug, owner_id, address, contact_phone, description,
                               cancellation_enabled)
  values (btrim(p_name), p_slug, v_uid, nullif(btrim(p_address), ''),
          nullif(btrim(p_contact_phone), ''), nullif(btrim(p_description), ''),
          p_cancellation_enabled)
  returning id into v_business_id;

  insert into public.instructor (business_id, user_id, display_name)
  values (v_business_id, v_uid, v_display_name);

  insert into public.subscription (business_id, plan_id) values (v_business_id, v_free_plan);
  return v_business_id;
end $$;

-- ---------------------------------------------------------------- listado público
-- Minúsculas y sin tildes, para que "nunez" encuentre "Núñez" sin sumar extensiones.
create function public.search_key(p_text text)
returns text
language sql immutable set search_path = ''
as $$
  select translate(lower(coalesce(p_text, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou');
$$;

-- Comercios activos (suscripción vigente) que eligieron aparecer. Solo datos públicos: nada
-- del dueño ni el teléfono. Búsqueda libre por nombre o dirección; paginado por offset con
-- orden estable (nombre, id) y tope de 50 por página.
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

revoke all on function public.is_reserved_slug(text), public.search_key(text),
  public.list_public_businesses(text, integer, integer) from public, anon, authenticated;
grant execute on function public.list_public_businesses(text, integer, integer)
  to anon, authenticated;
