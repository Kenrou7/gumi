-- Contacto del perfil: formato en la base y quién lo puede ver.
begin;
select plan(10);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set dueno '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set extrano '''00000000-0000-4000-8000-0000000000d9'''

insert into auth.users (instance_id, id, aud, role, email)
values ('00000000-0000-0000-0000-000000000000', :extrano, 'authenticated', 'authenticated', 'extrano9@gumi.test');
insert into public.profile (user_id, full_name, phone) values
  (:ana, 'Ana', '+54 9 11 5555-1234'),
  (:extrano, 'Extraño', '+54 9 11 4444-0000');

update auth.users set email = 'ana@gumi.test' where id = :ana;

-- Formato en la base
select lives_ok($$update public.profile set phone = '+54 9 351 555-1234' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  'acepta celular argentino con código de área de 3 dígitos');
select throws_ok($$update public.profile set phone = '+54 11 5555-1234' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '23514', null, 'rechaza un número sin el 9 de celular');
select throws_ok($$update public.profile set phone = '+54 9 11 555' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '23514', null, 'rechaza un número corto');
select throws_ok($$update public.profile set staff_phone = '+54 11 5555-1234' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '23514', null, 'rechaza un teléfono de profe sin el 9 de celular');

-- Visibilidad
select pg_temp.login(:beto);
select is((select count(*)::int from public.profile where user_id <> :beto), 0,
  'un alumno no lee el perfil (ni el contacto) de otro alumno');
select throws_ok($$select * from public.get_student_contact('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1')$$,
  '42501', null, 'un alumno no pide el contacto de otro');

select pg_temp.login(:dueno);
select is((select contact_email from public.get_student_contact(:biz, :ana)), 'ana@gumi.test',
  'el profe ve el mail de ingreso de su alumna como mail de contacto');
select is((select count(*)::int from public.get_student_contact(:biz, :extrano)), 0,
  'el profe no ve el contacto de quien no es alumno suyo');
select is((select count(*)::int from public.profile where user_id <> :dueno), 0,
  'el profe tampoco lee profile directo');

reset role;
set local role anon;
select throws_ok($$select * from public.get_student_contact('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1')$$,
  '42501', null, 'anon no pide contactos');

select * from finish();
rollback;
