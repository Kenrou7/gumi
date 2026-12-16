-- Ubicación del comercio: coordenadas de la dirección, confirmadas por el profe.
-- 5 decimales ≈ 1 m: sobra para "a 1,2 km". Sin coordenadas el comercio sigue andando (sin distancia).
alter table public.business
  add column latitude numeric(7, 5) check (latitude between -90 and 90),
  add column longitude numeric(8, 5) check (longitude between -180 and 180),
  add constraint business_location_pair check ((latitude is null) = (longitude is null));

-- Mismo permiso que el resto del perfil: el dueño/staff que ya edita la fila (RLS de business).
grant update (latitude, longitude) on public.business to authenticated;

-- Las coordenadas son de una dirección: si la dirección cambia (o se borra) y el mismo UPDATE no trae
-- coordenadas nuevas, las viejas dejan de valer. Sin dirección no hay ubicación.
create function public.business_location_follows_address()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.address is null then
    new.latitude := null;
    new.longitude := null;
  elsif new.address is distinct from old.address
    and new.latitude is not distinct from old.latitude
    and new.longitude is not distinct from old.longitude then
    new.latitude := null;
    new.longitude := null;
  end if;
  return new;
end;
$$;

create trigger business_location_follows_address
  before update of address, latitude, longitude on public.business
  for each row execute function public.business_location_follows_address();

revoke all on function public.business_location_follows_address() from public, anon, authenticated;
