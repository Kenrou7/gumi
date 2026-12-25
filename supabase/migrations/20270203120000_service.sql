-- Servicios (épica "Turnos por servicio", carta 1/5): lo que un comercio ofrece reservar a
-- cualquier hora libre (ej. "Maderoterapia", 90 min, $ 55.000). Acá solo el modelo y su
-- administración; las franjas, los horarios libres y las reservas vienen en las cartas siguientes.
--
-- Límites por plan: la tabla no los lleva. Cuando existan las reglas de Suscripciones se suman
-- como un trigger o un check que cuente filas de `service` por `business_id`, sin migrar datos.

-- ---------------------------------------------------------------- reglas del comercio
-- Preparación: minutos que se bloquean después de cada turno (0 para quien no la necesita).
-- Paso: cada cuántos minutos se ofrece un horario de inicio.
alter table public.business
  add column prep_minutes integer not null default 15 check (prep_minutes between 0 and 120),
  add column slot_step_minutes integer not null default 30 check (slot_step_minutes in (15, 30));
grant update (prep_minutes, slot_step_minutes) on public.business to authenticated;

-- ---------------------------------------------------------------- servicios
create table public.service (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 60),
  duration_minutes integer not null check (duration_minutes between 5 and 480 and duration_minutes % 5 = 0),
  price_ars integer not null check (price_ars > 0 and price_ars <= 100000000),
  active boolean not null default true,
  position integer not null default 0,  -- orden de aparición
  created_at timestamptz not null default now(),
  unique (id, business_id)
);
create unique index service_name_idx on public.service (business_id, lower(name));

-- Los servicios nuevos van al final de la lista.
create function public.service_set_position()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  select coalesce(max(s.position) + 1, 0) into new.position
  from public.service s where s.business_id = new.business_id;
  return new;
end $$;
revoke all on function public.service_set_position() from public, anon, authenticated;
create trigger service_set_position before insert on public.service
  for each row execute function public.service_set_position();

alter table public.service enable row level security;
revoke all on public.service from anon, authenticated;
grant select, insert, delete on public.service to authenticated;
grant update (name, duration_minutes, price_ars, active) on public.service to authenticated;

-- Solo el staff del comercio los ve y los administra; los alumnos los leerán por una función
-- pública en la carta de horarios libres.
create policy service_select on public.service for select to authenticated
  using (public.is_business_staff(business_id));
create policy service_insert on public.service for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy service_update on public.service for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
-- Todavía nada los referencia: se pueden borrar. Cuando haya reservas, el borrado pasa a desactivar.
create policy service_delete on public.service for delete to authenticated
  using (public.is_business_staff(business_id));
