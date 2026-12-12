-- Una misma cuenta es profe de su comercio y alumna de otro: cada permiso sale del comercio, no del rol.
begin;
select plan(9);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Dual: dueña de "Dual Estudio" y alumna del comercio del seed (estudio-gumi, con Ana y Beto).
insert into auth.users (instance_id, id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'dual@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f2', 'authenticated', 'authenticated', 'dual-alumno@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000003', 'Dual Estudio', 'dual-estudio', '00000000-0000-4000-8000-0000000000f1');
insert into public.membership (business_id, user_id, full_name)
values ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000f2', 'Alumno de Dual'),
       ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000f1', 'Dual Alumna');

select pg_temp.login('00000000-0000-4000-8000-0000000000f1');

select is(public.my_role(), 'profe', 'es profe aunque también sea alumna de otro comercio');
select is((select count(*)::int from public.business), 2, 've su comercio y el que cursa');
select is((select count(*)::int from public.membership where business_id = '00000000-0000-4000-8000-000000000001'), 1,
  'en el comercio que cursa solo ve su propia membresía (no la lista de alumnos)');
select is((select count(*)::int from public.membership where business_id = '00000000-0000-4000-8000-000000000003'), 1,
  'en su comercio ve a sus alumnos');
select throws_ok(
  $$insert into public.credit_ledger (business_id, user_id, delta, reason, created_by)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000f1', 10, 'manual_adjustment', '00000000-0000-4000-8000-0000000000f1')$$,
  '42501', null, 'no puede cargarse créditos en el comercio donde es alumna');
update public.business set name = 'Hackeado' where id = '00000000-0000-4000-8000-000000000001';
select isnt((select name from public.business where id = '00000000-0000-4000-8000-000000000001'), 'Hackeado',
  'no edita el comercio donde es alumna');
select lives_ok(
  $$update public.business set name = 'Dual Estudio 2' where id = '00000000-0000-4000-8000-000000000003'$$,
  'sí edita su propio comercio');
select is((select count(*)::int from public.booking where business_id = '00000000-0000-4000-8000-000000000001'
           and user_id <> '00000000-0000-4000-8000-0000000000f1'), 0,
  'no ve reservas de otros alumnos del comercio que cursa');
select ok((select count(*) from public.class_session where business_id = '00000000-0000-4000-8000-000000000001') > 0,
  've las clases del comercio que cursa, como alumna');

select * from finish();
rollback;
