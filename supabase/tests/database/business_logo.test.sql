-- Logo del comercio: ruta válida solo en la carpeta del propio comercio, y Storage con RLS por
-- comercio (solo el staff escribe; lectura pública).
begin;
select plan(13);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set dueno '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set otro '''00000000-0000-4000-8000-0000000000c1'''

insert into auth.users (instance_id, id, aud, role, email)
values ('00000000-0000-0000-0000-000000000000', :otro, 'authenticated', 'authenticated', 'otro-profe@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Otro Estudio', 'otro-estudio', :otro);
insert into public.instructor (business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000002', :otro, 'Otro Profe');

select is((select public from storage.buckets where id = 'business-logos'), true,
  'el bucket de logos es público para leer');

-- Formato de la ruta en la base
select pg_temp.login(:dueno);
select lives_ok($$update public.business set logo_path = '00000000-0000-4000-8000-000000000001/1700000000000.jpg' where id = '00000000-0000-4000-8000-000000000001'$$,
  'acepta una ruta dentro de la carpeta del comercio');
select throws_ok($$update public.business set logo_path = '00000000-0000-4000-8000-000000000002/1700000000000.jpg' where id = '00000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'rechaza apuntar a la carpeta de otro comercio');
select throws_ok($$update public.business set logo_path = '../x.jpg' where id = '00000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'rechaza una ruta con formato raro');

-- Storage: el staff escribe en la carpeta de su comercio
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('business-logos', '00000000-0000-4000-8000-000000000001/1.jpg', '00000000-0000-4000-8000-0000000000a1')$$,
  'el profe sube el logo de su comercio');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('business-logos', '00000000-0000-4000-8000-000000000002/1.jpg', '00000000-0000-4000-8000-0000000000a1')$$,
  '42501', null, 'no sube a la carpeta de otro comercio');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('business-logos', 'no-es-uuid/1.jpg', '00000000-0000-4000-8000-0000000000a1')$$,
  '42501', null, 'una carpeta que no es un id cae en la política sin romper');
reset role;

-- Una alumna no escribe, no cambia ni borra el logo
select pg_temp.login(:ana);
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('business-logos', '00000000-0000-4000-8000-000000000001/2.jpg', '00000000-0000-4000-8000-0000000000b1')$$,
  '42501', null, 'una alumna no sube logo');
update storage.objects set name = '00000000-0000-4000-8000-000000000001/9.jpg'
  where bucket_id = 'business-logos' and name = '00000000-0000-4000-8000-000000000001/1.jpg';
reset role;
-- (borrar directo con SQL lo bloquea Storage mismo; la política de delete es la de update)
select is((select count(*)::int from storage.objects where bucket_id = 'business-logos' and name = '00000000-0000-4000-8000-000000000001/1.jpg'), 1,
  'una alumna no cambia el logo');

-- El profe de otro comercio tampoco
select pg_temp.login(:otro);
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('business-logos', '00000000-0000-4000-8000-000000000001/3.jpg', '00000000-0000-4000-8000-0000000000c1')$$,
  '42501', null, 'el profe de otro comercio no sube logo');
update storage.objects set name = '00000000-0000-4000-8000-000000000001/8.jpg'
  where bucket_id = 'business-logos' and name = '00000000-0000-4000-8000-000000000001/1.jpg';
reset role;
select is((select count(*)::int from storage.objects where bucket_id = 'business-logos' and name = '00000000-0000-4000-8000-000000000001/1.jpg'), 1,
  'el profe de otro comercio no cambia el logo');

-- Las funciones públicas devuelven la ruta
select is((select logo_path from public.get_public_business((select slug from public.business where id = :biz))),
  '00000000-0000-4000-8000-000000000001/1700000000000.jpg', 'la página del comercio recibe el logo');
select is((select logo_path from public.list_public_businesses('otro-estudio')), null,
  'sin logo, Explorar devuelve null (la app muestra iniciales)');

select * from finish();
rollback;
