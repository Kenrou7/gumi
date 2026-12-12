-- Foto de perfil: ruta válida solo en la carpeta propia, Storage con RLS por carpeta,
-- y el profe ve la foto y el nombre actual de sus alumnos.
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

insert into public.profile (user_id, full_name) values (:ana, 'Ana Nueva')
  on conflict (user_id) do update set full_name = 'Ana Nueva';

-- Formato de la ruta en la base
select lives_ok($$update public.profile set avatar_path = '00000000-0000-4000-8000-0000000000b1/1700000000000.jpg' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  'acepta una ruta dentro de la carpeta propia');
select throws_ok($$update public.profile set avatar_path = '00000000-0000-4000-8000-0000000000b2/1700000000000.jpg' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '23514', null, 'rechaza apuntar a la carpeta de otra persona');
select throws_ok($$update public.profile set avatar_path = '../x.jpg' where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '23514', null, 'rechaza una ruta con formato raro');

-- Storage: cada uno escribe solo en su carpeta
select is((select public from storage.buckets where id = 'avatars'), true, 'el bucket de fotos es público para leer');

select pg_temp.login(:beto);
select lives_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-4000-8000-0000000000b2/1.jpg', '00000000-0000-4000-8000-0000000000b2')$$,
  'subir a la carpeta propia anda');
select throws_ok($$insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '00000000-0000-4000-8000-0000000000b1/2.jpg', '00000000-0000-4000-8000-0000000000b2')$$,
  '42501', null, 'subir a la carpeta de otro falla');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-4000-8000-0000000000b1/%'), 0,
  'no listo los archivos de otra persona');
reset role;

-- El profe ve nombre actual y foto
select pg_temp.login(:dueno);
select is((select full_name from public.get_students_overview(:biz) where user_id = :ana), 'Ana Nueva',
  'el profe ve el nombre actual del perfil');
select is((select avatar_path from public.get_students_overview(:biz) where user_id = :ana),
  '00000000-0000-4000-8000-0000000000b1/1700000000000.jpg', 'el profe ve la foto del alumno');
reset role;

select pg_temp.login(:beto);
select throws_ok($$select * from public.get_students_overview('00000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'un alumno no pide la lista de alumnos');

select * from finish();
rollback;
