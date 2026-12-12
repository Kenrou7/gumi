-- Tests de RLS sobre el esquema base. Corren contra la base local con el seed cargado:
--   npx supabase test db
begin;
select plan(31);

-- Segundo comercio (con su dueño y un alumno) para probar el aislamiento entre tenants.
insert into auth.users (instance_id, id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated', 'otro-profe@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000c2', 'authenticated', 'authenticated', 'otro-alumno@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'extra@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Otro Estudio', 'otro-estudio', '00000000-0000-4000-8000-0000000000c1');
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c1', 'Otro Profe');
insert into public.membership (business_id, user_id, full_name)
values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c2', 'Otro Alumno');
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000012',
        'Clase ajena', now() + interval '1 day', now() + interval '1 day 1 hour', 5);
insert into public.booking (id, business_id, session_id, user_id, status)
values ('00000000-0000-4000-8000-000000000042', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000032',
        '00000000-0000-4000-8000-0000000000c2', 'confirmed');
-- Reserva de Beto en el comercio 1 (para comprobar que Ana no la ve).
insert into public.booking (id, business_id, session_id, user_id, status)
select '00000000-0000-4000-8000-000000000041', business_id, id, '00000000-0000-4000-8000-0000000000b2', 'pending'
from public.class_session where business_id = '00000000-0000-4000-8000-000000000001' limit 1;
insert into public.booking (business_id, session_id, user_id, status)
select business_id, id, '00000000-0000-4000-8000-0000000000b1', 'confirmed'
from public.class_session where business_id = '00000000-0000-4000-8000-000000000001' limit 1;

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- ===== 1. RLS activo en todas las tablas
select is(
  (select count(*)::int from pg_tables t where t.schemaname = 'public' and not t.rowsecurity),
  0, 'todas las tablas de public tienen RLS activado');

-- ===== 2. anónimo: no ve ni escribe nada
set local role anon;
select throws_ok('select * from public.business', '42501', null, 'anon no puede leer business');
select throws_ok('select * from public.booking', '42501', null, 'anon no puede leer booking');
reset role;

-- ===== 3. alumna (Ana, comercio 1)
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.business), 1, 'Ana ve solo su comercio');
select is((select slug from public.business), 'estudio-gumi', 'el comercio visible es el suyo');
select is((select count(*)::int from public.instructor), 1, 'Ana ve los profes de su comercio');
select is((select count(*)::int from public.membership), 1, 'Ana ve solo su membresía');
select ok((select count(*) from public.class_template) = 2, 'Ana ve los horarios de su comercio');
select ok((select count(*) from public.class_session where business_id <> '00000000-0000-4000-8000-000000000001') = 0,
  'Ana no ve clases de otros comercios');
select ok((select count(*) from public.class_session) > 0, 'Ana ve las clases de su comercio');
select is((select count(*)::int from public.booking), 1, 'Ana ve solo sus reservas');
select is((select count(*)::int from public.credit_pack), 1, 'Ana ve su pack');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger), 4, 'Ana ve su saldo de créditos');
select throws_ok(
  $$insert into public.credit_ledger (business_id, user_id, delta, reason, created_by)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 10, 'manual_adjustment', '00000000-0000-4000-8000-0000000000b1')$$,
  '42501', null, 'Ana no puede regalarse créditos');
select throws_ok(
  $$insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 10, now() + interval '30 days', '00000000-0000-4000-8000-0000000000b1')$$,
  '42501', null, 'Ana no puede crearse un pack');
select throws_ok(
  $$insert into public.booking (business_id, session_id, user_id, status)
    select business_id, id, '00000000-0000-4000-8000-0000000000b1', 'confirmed' from public.class_session limit 1$$,
  '42501', null, 'Ana no reserva escribiendo directo (va por RPC)');
select throws_ok(
  $$insert into public.membership (business_id, user_id, full_name)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1', 'Colado')$$,
  '42501', null, 'Ana no puede sumar miembros');
update public.class_session set capacity = 999;
select is((select count(*)::int from public.class_session where capacity = 999), 0, 'Ana no puede editar clases');
delete from public.booking;
reset role;
select is((select count(*)::int from public.booking where business_id = '00000000-0000-4000-8000-000000000001'), 2,
  'Ana no pudo borrar reservas');

-- ===== 4. profe (comercio 1)
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.business), 1, 'el profe ve solo su comercio');
select is((select count(*)::int from public.membership), 2, 'el profe ve a todos sus alumnos');
select is((select count(*)::int from public.booking), 2, 'el profe ve las reservas de sus clases');
select is((select count(*)::int from public.credit_ledger), 1, 'el profe ve el libro de su comercio');
select lives_ok(
  $$insert into public.credit_ledger (business_id, user_id, delta, reason, created_by)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', 3, 'manual_adjustment', '00000000-0000-4000-8000-0000000000a1')$$,
  'el profe puede cargar un ajuste manual');
select throws_ok(
  $$insert into public.credit_ledger (business_id, user_id, delta, reason, created_by)
    values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c2', 3, 'manual_adjustment', '00000000-0000-4000-8000-0000000000a1')$$,
  '42501', null, 'el profe no puede tocar créditos de otro comercio');
select throws_ok(
  $$update public.credit_ledger set delta = 100$$, '42501', null, 'el libro de créditos no se edita');
select throws_ok(
  $$delete from public.credit_ledger$$, '42501', null, 'el libro de créditos no se borra');
select throws_ok(
  $$insert into public.booking (business_id, session_id, user_id, status)
    values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-0000000000b1', 'confirmed')$$,
  '42501', null, 'no se puede anotar a nadie en una clase que no da (RLS)');
-- Con una clase propia pero el comercio de otro, la RLS pasa y frena la FK compuesta.
select throws_ok(
  $$insert into public.booking (business_id, session_id, user_id, status)
    select '00000000-0000-4000-8000-000000000002', id, '00000000-0000-4000-8000-0000000000b1', 'cancelled'
    from public.class_session where business_id = '00000000-0000-4000-8000-000000000001' limit 1$$,
  '23503', null, 'no se puede reservar una clase de otro comercio (FK compuesta)');
reset role;

-- ===== 5. dueño de otro comercio: aislamiento
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select is((select count(*)::int from public.membership), 1, 'el otro profe solo ve su alumno');
select is((select count(*)::int from public.booking where business_id = '00000000-0000-4000-8000-000000000001'), 0,
  'el otro profe no ve reservas del comercio 1');
reset role;

select * from finish();
rollback;
