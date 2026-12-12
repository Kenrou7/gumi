-- El nombre del profe viaja en el horario público y en mis turnos, sin exponer otros datos suyos.
begin;
select plan(4);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set instr '''00000000-0000-4000-8000-000000000011'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Una', now() + interval '3 days', now() + interval '3 days 1 hour', 5);

-- Sin sesión (anon) también se ve el nombre.
create temp table expected on commit drop as
  select display_name from public.instructor where id = :instr;
grant select on expected to anon, authenticated;
set local role anon;
select is((select instructor_name from public.get_public_schedule('estudio-gumi')
           where session_id = '00000000-0000-4000-8000-0000000000f1'),
  (select display_name from expected),
  'el horario público trae el nombre del profe');
reset role;

-- Lo único del profe que sale es el nombre: ninguna otra columna lo identifica.
select is((select array_agg(a order by a) from unnest((select proargnames from pg_proc
             where proname = 'get_public_schedule')) a
           where a ~ '(instructor|user_id|email|phone)'), array['instructor_avatar_path', 'instructor_name'],
  'el horario público solo suma el nombre y la ruta de la foto del profe (ni user_id, mail ni teléfono)');
select is((select array_agg(a order by a) from unnest((select proargnames from pg_proc
             where proname = 'get_my_bookings')) a
           where a ~ '(instructor|user_id|email|phone)'), array['instructor_avatar_path', 'instructor_name'],
  'mis turnos solo suma el nombre y la ruta de la foto del profe');

select pg_temp.login(:ana);
select public.book_session('00000000-0000-4000-8000-0000000000f1');
select is((select instructor_name from public.get_my_bookings('estudio-gumi')
           where session_id = '00000000-0000-4000-8000-0000000000f1'),
  (select display_name from expected),
  'mis turnos trae el nombre del profe');

select * from finish();
rollback;
