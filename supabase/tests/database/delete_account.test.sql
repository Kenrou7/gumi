-- Eliminar la cuenta con anonimización: no queda nada personal, el historial del comercio sigue
-- cuadrando (créditos y reservas), las reservas futuras se cancelan y un profe no puede.
begin;
select plan(17);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_past '''00000000-0000-4000-8000-0000000000f3'''
\set s_future '''00000000-0000-4000-8000-0000000000f1'''

insert into public.profile (user_id, full_name, phone, avatar_path) values
  (:ana, 'Ana Alumna', '+54 9 11 5555-1234', :ana || '/123.jpg'), (:beto, 'Beto', null, null), (:teacher, 'Profe', null, null);
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_future, :biz, :instr, 'Futura', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_past, :biz, :instr, 'Pasada', now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 5);

select pg_temp.login(:ana);
select * from public.book_session(:s_future);
reset role;
-- Ana ya fue a una clase pasada, que consumió un crédito.
insert into public.booking (business_id, session_id, user_id, status) values (:biz, :s_past, :ana, 'attended');
create temp table before_totals as
  select (select count(*) from public.booking where business_id = :biz) as bookings,
         (select count(*) from public.membership where business_id = :biz) as memberships;
create function pg_temp.ana_rows() returns bigint language sql as $$
  select (select count(*) from public.booking where user_id = '00000000-0000-4000-8000-0000000000b1')
       + (select count(*) from public.credit_pack where user_id = '00000000-0000-4000-8000-0000000000b1')
       + (select count(*) from public.credit_ledger where user_id = '00000000-0000-4000-8000-0000000000b1')
       + (select count(*) from public.membership where user_id = '00000000-0000-4000-8000-0000000000b1')
       + (select count(*) from public.profile where user_id = '00000000-0000-4000-8000-0000000000b1')
       + (select count(*) from public.legal_acceptance where user_id = '00000000-0000-4000-8000-0000000000b1')
$$;
create temp table ledger_before as
  select coalesce(sum(delta), 0) as total from public.credit_ledger where business_id = :biz and user_id = :ana;

-- ===== permisos: solo la service role
select is(has_function_privilege('authenticated', 'public.anonymize_user(uuid)', 'execute'), false,
  'una persona logueada no puede anonimizar (solo la service role)');
select is(has_function_privilege('service_role', 'public.anonymize_user(uuid)', 'execute'), true,
  'la service role sí');

-- ===== un profe no
select throws_ok($$select public.anonymize_user('00000000-0000-4000-8000-0000000000a1')$$,
  'P0001', 'teacher_has_business', 'un profe con comercio no se elimina');

-- ===== anonimizar a Ana
select is(public.anonymize_user(:ana), 1, 'cancela su única reserva futura');
select is(pg_temp.ana_rows(), 0::bigint, 'no queda ninguna fila a nombre de Ana');
select is((select count(*)::int from public.profile where full_name like 'Ana%' or phone = '+54 9 11 5555-1234'
           or avatar_path like :ana || '/%'), 0, 'no queda su nombre, teléfono ni foto');
select is((select count(*)::int from public.membership where full_name like 'Ana%'), 0,
  'ni su nombre en la membresía');

-- ===== el historial sigue cuadrando
select is((select count(*)::int from public.booking where business_id = :biz),
  (select bookings::int from before_totals), 'el comercio conserva todas las reservas');
select is((select count(*)::int from public.membership where business_id = :biz),
  (select memberships::int from before_totals), 'y la misma cantidad de membresías');
select is((select coalesce(sum(l.delta), 0) from public.credit_ledger l
           join public.profile pr on pr.user_id = l.user_id
           where l.business_id = :biz and pr.anonymized_at is not null),
  (select total + 1 from ledger_before), 'los movimientos de créditos se conservan, más el reintegro de la reserva cancelada');
select is((select status::text from public.booking where session_id = :s_future and user_id in
           (select user_id from public.profile where anonymized_at is not null)), 'cancelled',
  'la reserva futura queda cancelada');

-- ===== el profe ve "Alumno eliminado" en el historial, no en la lista de alumnos
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_session_roster(:s_past) where full_name = 'Alumno eliminado'), 1,
  'el historial de la clase pasada muestra "Alumno eliminado"');
select is((select count(*)::int from public.get_students_overview(:biz) where full_name = 'Alumno eliminado'), 0,
  'la lista de alumnos no la incluye');
select is((select count(*)::int from public.get_students_overview(:biz) where user_id = :beto), 1,
  'el resto de las alumnas sigue');

-- ===== reintento (falló el borrado en auth.users): no hace nada
reset role;
select is(public.anonymize_user(:ana), 0, 'reintentar no hace nada');
select is((select count(*)::int from public.profile where anonymized_at is not null), 1,
  'y no crea otro fantasma');
select is((select banned_until from auth.users u join public.profile pr on pr.user_id = u.id
           where pr.anonymized_at is not null and u.email is null limit 1), 'infinity'::timestamptz,
  'el fantasma no tiene mail y no puede ingresar');

select * from finish();
rollback;
