-- Alta de comercio con ubicación: la dirección elegida de las sugerencias llega con sus coordenadas.
-- La validación es la de la edición (rangos y "las dos o ninguna" las exigen los check de business);
-- sin dirección no hay ubicación, igual que el trigger business_location_follows_address.
drop function public.create_business(text, text, text, text, text, boolean);

create function public.create_business(
  p_name text,
  p_slug text,
  p_address text default null,
  p_contact_phone text default null,
  p_description text default null,
  p_cancellation_enabled boolean default true,
  p_latitude numeric default null,
  p_longitude numeric default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_display_name text;
  v_free_plan uuid;
  v_address text := nullif(btrim(p_address), '');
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
                               cancellation_enabled, latitude, longitude)
  values (btrim(p_name), p_slug, v_uid, v_address, nullif(btrim(p_contact_phone), ''),
          nullif(btrim(p_description), ''), p_cancellation_enabled,
          case when v_address is null then null else p_latitude end,
          case when v_address is null then null else p_longitude end)
  returning id into v_business_id;

  insert into public.instructor (business_id, user_id, display_name)
  values (v_business_id, v_uid, v_display_name);

  insert into public.subscription (business_id, plan_id) values (v_business_id, v_free_plan);
  return v_business_id;
end $$;

revoke all on function public.create_business(text, text, text, text, text, boolean, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.create_business(text, text, text, text, text, boolean, numeric, numeric)
  to authenticated;
