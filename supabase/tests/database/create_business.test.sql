-- Alta de comercio: RPC transaccional, un comercio por dueño, edición acotada y datos públicos.
begin;
select plan(27);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (instance_id, id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'dueno@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f2', 'authenticated', 'authenticated', 'otra@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f3', 'authenticated', 'authenticated', 'sinperfil@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f4', 'authenticated', 'authenticated', 'mapa@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f5', 'authenticated', 'authenticated', 'sindir@gumi.test');
insert into public.profile (user_id, full_name) values
  ('00000000-0000-4000-8000-0000000000f1', 'Dani Dueño'),
  ('00000000-0000-4000-8000-0000000000f2', 'Otra Profe'),
  ('00000000-0000-4000-8000-0000000000f4', 'Profe Mapa'),
  ('00000000-0000-4000-8000-0000000000f5', 'Profe Sin Dirección');

select is((select count(*)::int from public.plan where code = 'free' and max_active_members = 30), 1,
          'existe el plan Gratis con su límite en la base');

-- Sin sesión
set local role anon;
select throws_ok($$select public.create_business('X Estudio', 'x-estudio')$$, '42501', null,
  'anon no crea comercios');
select lives_ok($$select * from public.get_public_business('no-existe')$$, 'anon consulta datos públicos');
reset role;

-- Alta
select pg_temp.login('00000000-0000-4000-8000-0000000000f1');
select is(public.is_slug_available('mi-estudio'), true, 'slug libre');
select lives_ok($$select public.create_business('  Mi Estudio ', 'mi-estudio', 'Calle 1', '+54 11 5555-1234', 'Yoga', false)$$,
  'crea el comercio');
select is(public.is_slug_available('mi-estudio'), false, 'slug ocupado después del alta');
select is((select count(*)::int from public.business where name = 'Mi Estudio' and owner_id = auth.uid()
           and cancellation_enabled = false and cancellation_hours = 24), 1,
  'guarda el perfil (nombre recortado, cancelación apagada, 24h)');
select is((select display_name from public.instructor where user_id = auth.uid()), 'Dani Dueño',
  'crea el profe con el nombre del perfil');
select is((select p.code from public.subscription s join public.plan p on p.id = s.plan_id
           where s.status = 'active'), 'free', 'queda en el plan Gratis');
select is(public.my_role(), 'profe', 'pasa a ser profe');
select throws_ok($$select public.create_business('Otro', 'otro-estudio')$$, 'P0001', null,
  'un solo comercio por dueño');
select throws_ok($$insert into public.business (name, slug, owner_id) values ('Directo', 'directo', auth.uid())$$,
  '42501', null, 'no se inserta directo en business');

-- Edición: el slug no se toca
select lives_ok($$update public.business set description = 'Nueva descripción'$$, 'el dueño edita su perfil');
select lives_ok($$update public.business set description = repeat('x', 500)$$, 'la descripción admite 500 caracteres');
select throws_ok($$update public.business set description = repeat('x', 501)$$, '23514', null, 'la descripción no pasa de 500');
select throws_ok($$update public.business set slug = 'otro-link'$$, '42501', null, 'el slug no se edita');
select throws_ok($$update public.business set cancellation_hours = 1$$, '42501', null,
  'las horas de cancelación del plan Gratis no se editan');

-- Otra persona
select pg_temp.login('00000000-0000-4000-8000-0000000000f2');
select throws_ok($$select public.create_business('Copia', 'mi-estudio')$$, '23505', null, 'slug único');
select is((select count(*)::int from public.business), 0, 'no ve comercios ajenos');

-- Ubicación al crear
select pg_temp.login('00000000-0000-4000-8000-0000000000f4');
select throws_ok($$select public.create_business('Lat Mala', 'lat-mala', 'Calle 1', null, null, true, 91, -58.38)$$,
  '23514', null, 'latitud fuera de rango');
select throws_ok($$select public.create_business('Lon Mala', 'lon-mala', 'Calle 1', null, null, true, -34.6, 181)$$,
  '23514', null, 'longitud fuera de rango');
select throws_ok($$select public.create_business('Una Sola', 'una-sola', 'Calle 1', null, null, true, -34.6, null)$$,
  '23514', null, 'las coordenadas van las dos o ninguna');
select lives_ok($$select public.create_business('Con Mapa', 'con-mapa', 'Corrientes 1234', null, null, true, -34.60372, -58.38159)$$,
  'crea el comercio con coordenadas');
select is((select count(*)::int from public.business where slug = 'con-mapa'
           and latitude = -34.60372 and longitude = -58.38159), 1, 'guarda las coordenadas');

select pg_temp.login('00000000-0000-4000-8000-0000000000f5');
select lives_ok($$select public.create_business('Sin Dir', 'sin-dir', null, null, null, true, -34.60372, -58.38159)$$,
  'sin dirección se crea igual');
select is((select count(*)::int from public.business where slug = 'sin-dir'
           and latitude is null and longitude is null), 1, 'sin dirección no hay coordenadas');

-- Sin perfil
select pg_temp.login('00000000-0000-4000-8000-0000000000f3');
select throws_ok($$select public.create_business('Sin Perfil', 'sin-perfil')$$, 'P0001', null,
  'exige perfil de usuario');

select * from finish();
rollback;
