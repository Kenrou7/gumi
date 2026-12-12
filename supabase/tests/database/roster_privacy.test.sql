-- Quién asiste a una clase lo ve solo el profe de esa clase. Sin sesión, los alumnos y los
-- demás profes (de otro comercio o del mismo) ven solo cuántos hay.
--   npx supabase test db
begin;
select plan(28);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

create function pg_temp.logout() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set eva '''00000000-0000-4000-8000-0000000000e1'''
\set instr_eva '''00000000-0000-4000-8000-000000000013'''
\set owner_b '''00000000-0000-4000-8000-0000000000c1'''
\set s_a '''00000000-0000-4000-8000-0000000000f1'''
\set s_e '''00000000-0000-4000-8000-0000000000f2'''

-- ===== Datos: Eva es otra profe del mismo comercio; el comercio B tiene su propio dueño.
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :eva, 'authenticated', 'authenticated', 'eva@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :owner_b, 'authenticated', 'authenticated', 'dueno-b@gumi.test');
insert into public.instructor (id, business_id, user_id, display_name)
values (:instr_eva, :biz, :eva, 'Eva Profe');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Comercio B', 'comercio-b', :owner_b);
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', :owner_b, 'Profe B');

-- s_a la da el profe del seed; s_e, Eva. Ana está confirmada en s_a; Beto pidió lugar en las dos.
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_a, :biz, :instr, 'Clase de A', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_e, :biz, :instr_eva, 'Clase de Eva', now() + interval '4 days', now() + interval '4 days 1 hour', 5);
insert into public.booking (id, business_id, session_id, user_id, status) values
  ('00000000-0000-4000-8000-0000000000e1', :biz, :s_a, :ana, 'confirmed'),
  ('00000000-0000-4000-8000-0000000000e2', :biz, :s_a, :beto, 'pending'),
  ('00000000-0000-4000-8000-0000000000e3', :biz, :s_e, :beto, 'pending');
insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
select business_id, 'pending_booking', id, user_id, session_id from public.booking
where id in ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000e3');

-- ===== la página pública solo devuelve números (y el nombre del profe)
select is(
  (select array_agg(a order by a) from unnest(
     (select p.proargnames from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'get_public_schedule')) a
   where a in ('user_id', 'full_name', 'avatar_path', 'email', 'phone')),
  null, 'get_public_schedule no devuelve datos de alumnos');

-- ===== sin sesión
set local role anon;
select throws_ok($$select * from public.booking$$, '42501', null, 'sin sesión no se leen reservas');
select throws_ok($$select * from public.membership$$, '42501', null, 'sin sesión no se leen alumnos');
select throws_ok($$select * from public.profile$$, '42501', null, 'sin sesión no se leen perfiles');
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000f1')$$,
  '42501', null, 'sin sesión no se lee la lista de una clase');
select throws_ok($$select * from public.get_sessions_attendees('00000000-0000-4000-8000-000000000001',
  array['00000000-0000-4000-8000-0000000000f1']::uuid[])$$,
  '42501', null, 'sin sesión no se leen los anotados de la agenda');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_a),
  3, 'sin sesión se ve cuántos lugares quedan');
select pg_temp.logout();

-- ===== alumna con sesión
select pg_temp.login(:ana);
select is((select count(*)::int from public.booking where user_id <> :ana), 0,
  'una alumna no ve reservas de otros, ni de su clase');
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000f1')$$,
  '42501', 'forbidden', 'una alumna no lee la lista de su clase');
select throws_ok($$select * from public.get_sessions_attendees('00000000-0000-4000-8000-000000000001',
  array['00000000-0000-4000-8000-0000000000f1']::uuid[])$$,
  '42501', 'forbidden', 'una alumna no lee los anotados de la agenda');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_a),
  3, 'la alumna ve cuántos lugares quedan');
select pg_temp.logout();

-- ===== profe de otro comercio
select pg_temp.login(:owner_b);
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000f1')$$,
  '42501', 'forbidden', 'un profe de otro comercio no lee la lista');
select is((select count(*)::int from public.booking where business_id = :biz), 0,
  'un profe de otro comercio no ve reservas');
select throws_ok($$select * from public.get_sessions_attendees('00000000-0000-4000-8000-000000000001',
  array['00000000-0000-4000-8000-0000000000f1']::uuid[])$$,
  '42501', 'forbidden', 'un profe de otro comercio no lee los anotados');
select pg_temp.logout();

-- ===== otra profe del mismo comercio (Eva): solo lo de su clase
select pg_temp.login(:eva);
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000f1')$$,
  '42501', 'forbidden', 'otra profe del comercio no lee la lista de una clase ajena');
select is((select count(*)::int from public.booking where session_id = :s_a), 0,
  'otra profe del comercio no ve las reservas de una clase ajena');
select is(
  (select array_agg(distinct session_id) from public.get_sessions_attendees(:biz, array[:s_a, :s_e]::uuid[])),
  array[:s_e]::uuid[], 'la agenda de Eva trae anotados solo de su clase');
select is(
  (select array_agg(session_id) from public.get_pending_requests(:biz)),
  array[:s_e]::uuid[], 'Eva ve solicitudes solo de su clase');
select is(
  (select array_agg(session_id) from public.staff_notification),
  array[:s_e]::uuid[], 'Eva ve avisos solo de su clase');
select is((select count(*)::int from public.get_session_roster(:s_e)), 1,
  'Eva lee la lista de su clase');
select pg_temp.logout();

-- ===== profe de la clase: sigue viendo su lista
select pg_temp.login(:teacher);
select is(
  (select array_agg(full_name order by full_name) from public.get_session_roster(:s_a)),
  array['Ana Alumna', 'Beto Alumno'], 'el profe de la clase ve su lista');
select is((select count(*)::int from public.booking where session_id = :s_a), 2,
  'el profe de la clase ve sus reservas');
select is(
  (select array_agg(distinct session_id) from public.get_sessions_attendees(:biz, array[:s_a, :s_e]::uuid[])),
  array[:s_a]::uuid[], 'la agenda del profe trae anotados solo de su clase');
select is(
  (select array_agg(session_id) from public.get_pending_requests(:biz) where session_id in (:s_a, :s_e)),
  array[:s_a]::uuid[], 'el profe ve solicitudes solo de su clase');
select is(
  (select array_agg(session_id) from public.staff_notification where session_id in (:s_a, :s_e)),
  array[:s_a]::uuid[], 'el profe ve avisos solo de su clase');
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000f2')$$,
  '42501', 'forbidden', 'ser dueño del comercio no alcanza para leer la lista de otra profe');
select is((select count(*)::int from public.booking where session_id = :s_e), 0,
  'el dueño no ve las reservas de la clase de otra profe');
select throws_ok($$select * from public.get_session_roster('00000000-0000-4000-8000-0000000000ff')$$,
  'P0002', 'session_not_found', 'una clase que no existe sigue avisando que no existe');
select pg_temp.logout();

select * from finish();
rollback;
