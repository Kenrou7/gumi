-- Explorar: qué comercios y qué datos expone list_public_businesses, la opción de no
-- aparecer y los slugs reservados.
begin;
select plan(20);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set owner1 '''00000000-0000-4000-8000-0000000000e1'''
\set owner2 '''00000000-0000-4000-8000-0000000000e2'''
\set owner3 '''00000000-0000-4000-8000-0000000000e3'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :owner1::uuid, 'authenticated', 'authenticated', 'e1@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :owner2::uuid, 'authenticated', 'authenticated', 'e2@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :owner3::uuid, 'authenticated', 'authenticated', 'e3@gumi.test');
insert into public.profile (user_id, full_name) values
  (:owner1::uuid, 'Uno'), (:owner2::uuid, 'Dos'), (:owner3::uuid, 'Tres');

-- Solo aislamos los comercios de este test.
update public.business set listed_in_explore = false;

select pg_temp.login(:owner1::uuid);
select public.create_business('Yoga Ñandú', 'yoga-nandu', 'Av. Cabildo 100, Núñez', '+54 11 5555-1234', 'Yoga para todos');
reset role;
select pg_temp.login(:owner2::uuid);
select public.create_business('Box Palermo', 'box-palermo', 'Honduras 4000, Palermo');
reset role;
select pg_temp.login(:owner3::uuid);
select public.create_business('Pilates Oculto', 'pilates-oculto');
update public.business set listed_in_explore = false where owner_id = :owner3::uuid;
reset role;

-- Explorar solo muestra comercios listos para reservar (precio activo + datos de cobro).
insert into public.price_option (business_id, kind, quantity, price_ars)
select b.id, 'single', 1, 5000 from public.business b where not exists (
  select 1 from public.price_option o where o.business_id = b.id);
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
select b.id, 'gumi.alias', 'Titular', '5491155551234' from public.business b where not exists (
  select 1 from public.payment_info p where p.business_id = b.id);

-- Dos clases esta semana y una fuera de la ventana de 7 días.
insert into public.class_session (business_id, instructor_id, title, starts_at, ends_at, capacity)
select b.id, i.id, 'Box', now() + v.d, now() + v.d + interval '1 hour', 10
from public.business b
join public.instructor i on i.business_id = b.id
cross join (values (interval '1 day'), (interval '2 days'), (interval '10 days')) as v(d)
where b.slug = 'box-palermo';

-- ===== qué se lista
set local role anon;
select is((select count(*)::int from public.list_public_businesses()), 2,
  'sin login se listan los comercios visibles');
select is((select array_agg(slug order by slug) from public.list_public_businesses()),
  array['box-palermo', 'yoga-nandu'], 'el que eligió no aparecer queda afuera');
select is((select name from public.list_public_businesses() where slug = 'yoga-nandu'), 'Yoga Ñandú',
  'devuelve nombre');
select is((select address from public.list_public_businesses() where slug = 'yoga-nandu'), 'Av. Cabildo 100, Núñez',
  'devuelve dirección');
select is((select description from public.list_public_businesses() where slug = 'yoga-nandu'), 'Yoga para todos',
  'devuelve descripción');
select is((select upcoming_classes from public.list_public_businesses() where slug = 'yoga-nandu'), 0,
  'sin clases cuenta cero');
select is((select upcoming_classes from public.list_public_businesses() where slug = 'box-palermo'), 2,
  'cuenta las clases de los próximos 7 días');
-- Expone exactamente estas columnas: nunca teléfono, dueño ni ids internos.
select is(
  (select array_agg(p.parameter_name::text order by p.ordinal_position)
   from information_schema.parameters p
   join information_schema.routines r on r.specific_name = p.specific_name
   where r.routine_schema = 'public' and r.routine_name = 'list_public_businesses'
     and p.parameter_mode = 'OUT'),
  array['slug', 'name', 'description', 'address', 'upcoming_classes', 'logo_path', 'latitude', 'longitude'],
  'solo columnas públicas (sin teléfono ni dueño)');
reset role;

-- ===== búsqueda y paginado
set local role anon;
select is((select array_agg(slug) from public.list_public_businesses('nandu')), array['yoga-nandu'],
  'busca por nombre sin importar tildes');
select is((select array_agg(slug) from public.list_public_businesses('PALERMO')), array['box-palermo'],
  'busca por barrio sin importar mayúsculas');
select is((select array_agg(slug) from public.list_public_businesses('nunez')), array['yoga-nandu'],
  'busca por dirección');
select is((select count(*)::int from public.list_public_businesses('%')), 0,
  'los comodines se buscan como texto');
select is((select array_agg(slug) from public.list_public_businesses('  ', 1, 1)), array['yoga-nandu'],
  'pagina con orden estable por nombre');
select is((select count(*)::int from public.list_public_businesses(null, 1000, 0)), 2,
  'un límite enorme no rompe (se acota)');
reset role;

-- ===== punto del comercio (para la distancia, que se calcula en el dispositivo)
reset role;
update public.business set latitude = -34.55, longitude = -58.46 where slug = 'yoga-nandu';
set local role anon;
select is(
  (select array[latitude::text, longitude::text] from public.list_public_businesses('nandu')),
  array['-34.55000', '-58.46000'],
  'devuelve el punto confirmado del comercio (y null si no lo confirmó)');
reset role;

-- ===== comercio inactivo
update public.subscription set status = 'cancelled'
where business_id = (select id from public.business where slug = 'box-palermo');
set local role anon;
select is((select array_agg(slug) from public.list_public_businesses()), array['yoga-nandu'],
  'sin suscripción activa no aparece');
reset role;

-- ===== el dueño elige
select pg_temp.login(:owner1::uuid);
update public.business set listed_in_explore = false where owner_id = :owner1::uuid;
reset role;
select is((select listed_in_explore from public.business where slug = 'yoga-nandu'), false,
  'el dueño puede ocultar su comercio');

-- ===== slugs reservados
select pg_temp.login(:owner3::uuid);
select is(public.is_slug_available('explorar'), false, 'explorar está reservado');
select is(public.is_slug_available('profe'), false, 'las rutas de primer nivel están reservadas');
select throws_ok($$select public.create_business('X', 'explorar')$$, 'P0001', 'slug reserved',
  'no se puede crear un comercio con un slug reservado');
reset role;

select * from finish();
rollback;
