-- Link/QR del comercio: horarios públicos por slug y alta del alumno como miembro.
-- Usa el seed (comercio 1, slug estudio-gumi; Ana y Beto ya son alumnos).
begin;
select plan(15);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set carla '''00000000-0000-4000-8000-0000000000c1'''
\set diego '''00000000-0000-4000-8000-0000000000c2'''
\set eva '''00000000-0000-4000-8000-0000000000c3'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :carla::uuid, 'authenticated', 'authenticated', 'carla@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :diego::uuid, 'authenticated', 'authenticated', 'diego@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :eva::uuid, 'authenticated', 'authenticated', 'eva@gumi.test');
insert into public.profile (user_id, full_name) values (:carla::uuid, 'Carla Nueva'), (:diego::uuid, 'Diego Nuevo');

-- ===== horarios públicos
set local role anon;
select ok((select count(*) from public.get_public_schedule('estudio-gumi')) > 0,
  'sin login se ven los horarios del comercio');
select is((select count(*) from public.get_public_schedule('no-existe')), 0::bigint,
  'un slug inexistente no devuelve nada');
select is((select count(*) from public.get_public_schedule('estudio-gumi') where starts_at > now() + interval '14 days'),
  0::bigint, 'solo los próximos 14 días');
select is((select count(*) from public.get_public_schedule('estudio-gumi') where booked_by_me), 0::bigint,
  'sin login nada figura como reservado por mí');
select throws_ok($$select public.join_business('estudio-gumi')$$, '42501', null, 'anon no se suma');
reset role;

-- cupo y reservas: la lista cuenta las reservas vivas y marca la mía
create temp table first_session as
  select id from public.class_session where business_id = :biz::uuid and status = 'scheduled'
  and starts_at > now() order by starts_at limit 1;
grant select on first_session to authenticated, anon;
insert into public.booking (business_id, session_id, user_id, status)
select :biz::uuid, id, :ana::uuid, 'confirmed' from first_session;
select pg_temp.login(:ana::uuid);
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = (select id from first_session)),
  (select capacity - 1 from public.class_session where id = (select id from first_session)),
  'los lugares libres descuentan las reservas vivas');
select ok((select booked_by_me from public.get_public_schedule('estudio-gumi') where session_id = (select id from first_session)),
  'la sesión reservada por mí figura como mía');
reset role;
update public.class_session set status = 'cancelled' where id = (select id from first_session);
select ok((select cancelled from public.get_public_schedule('estudio-gumi') where session_id = (select id from first_session)),
  'las clases canceladas se marcan');

-- ===== sumarse
select pg_temp.login(:carla::uuid);
select is(public.join_business('estudio-gumi'), :biz::uuid, 'Carla se suma por el link');
select is((select count(*)::int from public.membership where business_id = :biz::uuid and user_id = :carla::uuid), 1,
  'queda como miembro con su nombre de perfil');
select lives_ok($$select public.join_business('estudio-gumi')$$, 'sumarse dos veces es idempotente');
select is((select count(*)::int from public.membership where business_id = :biz::uuid and user_id = :carla::uuid), 1,
  'no se duplica la membresía');
reset role;

-- límite de alumnos activos del plan (vive en la base)
insert into public.subscription (business_id, plan_id)
select :biz::uuid, id from public.plan where code = 'free'
on conflict do nothing; -- el seed ya puede traerla
-- Ana (del seed) es la única clienta activa: con tope 1 el comercio queda lleno.
update public.plan set max_active_members = 1 where code = 'free';
select pg_temp.login(:diego::uuid);
select throws_ok($$select public.join_business('estudio-gumi')$$, 'P0001', 'member_limit_reached',
  'con el comercio lleno no se suma más gente');
reset role;

select pg_temp.login(:teacher::uuid);
select is(public.join_business('estudio-gumi'), :biz::uuid, 'el profe no se suma como alumno');
reset role;
select is((select count(*)::int from public.membership where business_id = :biz::uuid and user_id = :teacher::uuid), 0,
  'y no queda una membresía suya');

select * from finish();
rollback;
