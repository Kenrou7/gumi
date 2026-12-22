-- Perfil, aceptación legal y rol: cada usuario solo toca lo suyo.
begin;
select plan(15);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

insert into auth.users (instance_id, id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000e1', 'authenticated', 'authenticated', 'nuevo@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000e2', 'authenticated', 'authenticated', 'otro@gumi.test');

select is((select count(*)::int from pg_tables where schemaname = 'public'
           and tablename in ('profile', 'legal_acceptance') and not rowsecurity),
          0, 'RLS activo en profile y legal_acceptance');

set local role anon;
select throws_ok('select * from public.profile', '42501', null, 'anon no lee profile');
select throws_ok('select * from public.legal_acceptance', '42501', null, 'anon no lee legal_acceptance');
reset role;

select pg_temp.login('00000000-0000-4000-8000-0000000000e1');
select lives_ok($$insert into public.profile (user_id, full_name, phone)
  values ('00000000-0000-4000-8000-0000000000e1', 'Nuevo Usuario', '+54 9 11 5555-1234')$$,
  'crea su propio perfil');
select throws_ok($$insert into public.profile (user_id, full_name)
  values ('00000000-0000-4000-8000-0000000000e2', 'Suplantado')$$,
  '42501', null, 'no crea el perfil de otro');
select throws_ok($$insert into public.profile (user_id, full_name)
  values ('00000000-0000-4000-8000-0000000000e1', 'Duplicado')$$,
  '23505', null, 'un solo perfil por usuario');

select lives_ok($$insert into public.legal_acceptance (user_id, kind, version)
  values ('00000000-0000-4000-8000-0000000000e1', 'terms', '2026-12-01')$$,
  'registra su aceptación');
select throws_ok($$insert into public.legal_acceptance (user_id, kind, version)
  values ('00000000-0000-4000-8000-0000000000e2', 'terms', '2026-12-01')$$,
  '42501', null, 'no registra aceptaciones de otro');
select throws_ok($$update public.legal_acceptance set version = 'x'$$,
  '42501', null, 'la aceptación no se edita');
select lives_ok($$insert into public.legal_acceptance (user_id, kind, version)
  values ('00000000-0000-4000-8000-0000000000e1', 'health_data_pledge', '2026-12-21')$$,
  'registra su compromiso de no cargar datos de salud');
select throws_ok($$insert into public.legal_acceptance (user_id, kind, version)
  values ('00000000-0000-4000-8000-0000000000e1', 'otra_cosa', '2026-12-21')$$,
  '23514', null, 'no acepta tipos de aceptación desconocidos');

select is(public.my_role(), 'alumno', 'sin comercio es alumno');

select pg_temp.login('00000000-0000-4000-8000-0000000000e2');
select is((select count(*)::int from public.profile), 0, 'no ve perfiles ajenos');
select is((select count(*)::int from public.legal_acceptance), 0, 'no ve aceptaciones ajenas');

reset role;
insert into public.business (name, slug, owner_id)
values ('Nuevo Estudio', 'nuevo-estudio', '00000000-0000-4000-8000-0000000000e2');
select pg_temp.login('00000000-0000-4000-8000-0000000000e2');
select is(public.my_role(), 'profe', 'dueño de un comercio es profe');

select * from finish();
rollback;
