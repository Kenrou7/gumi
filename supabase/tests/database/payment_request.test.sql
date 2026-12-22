-- Reservar con pago por transferencia: pedidos de pago, monto guardado, créditos primero,
-- confirmar/rechazar en una transacción y permisos. Usa el seed (profe a1; Ana con 4 créditos,
-- Beto sin créditos; comercio estudio-gumi).
begin;
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(41);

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
\set s1 '''00000000-0000-4000-8000-0000000000f1'''
\set s2 '''00000000-0000-4000-8000-0000000000f2'''
\set s3 '''00000000-0000-4000-8000-0000000000f3'''
\set s4 '''00000000-0000-4000-8000-0000000000f4'''
\set s5 '''00000000-0000-4000-8000-0000000000f7'''
\set s6 '''00000000-0000-4000-8000-0000000000f8'''
\set s_started '''00000000-0000-4000-8000-0000000000f5'''
\set s_soon '''00000000-0000-4000-8000-0000000000f6'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s1, :biz, :instr, 'Uno', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s2, :biz, :instr, 'Dos', now() + interval '4 days', now() + interval '4 days 1 hour', 5),
  (:s3, :biz, :instr, 'Tres', now() + interval '5 days', now() + interval '5 days 1 hour', 5),
  (:s4, :biz, :instr, 'Cuatro', now() + interval '6 days', now() + interval '6 days 1 hour', 5),
  (:s_started, :biz, :instr, 'Empezada', now() - interval '10 minutes', now() + interval '50 minutes', 5),
  (:s5, :biz, :instr, 'Cinco', now() + interval '7 days', now() + interval '7 days 1 hour', 5),
  (:s6, :biz, :instr, 'Seis', now() + interval '2 days', now() + interval '2 days 1 hour', 5),
  (:s_soon, :biz, :instr, 'Ya mismo', now() + interval '1 hour', now() + interval '2 hours', 5);

insert into public.price_option (id, business_id, kind, quantity, price_ars, validity_days) values
  ('00000000-0000-4000-8000-0000000000c1', :biz, 'single', 1, 30000, null),
  ('00000000-0000-4000-8000-0000000000c2', :biz, 'pack', 4, 110000, 45);
\set single '''00000000-0000-4000-8000-0000000000c1'''
\set pack4 '''00000000-0000-4000-8000-0000000000c2'''

-- ===== sin datos de cobro del profe no se puede pagar
select pg_temp.login(:beto);
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "%s", "count": 1}]')$$, :s1, :single::uuid),
  'P0001', 'payment_info_missing', 'sin alias del profe no se arma el pedido');
reset role;
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values (:biz, 'gumi.estudio', 'Profe Gumi', '5491155551234');

-- ===== validaciones del pedido (Beto no tiene créditos)
select pg_temp.login(:beto);
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[]')$$, :s1),
  'P0001', 'payment_required', 'sin créditos hay que pagar algo');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid, %L::uuid], '[{"option_id": "%s", "count": 1}]')$$, :s1, :s2, :single::uuid),
  'P0001', 'invalid_lines', 'lo comprado tiene que alcanzar para las clases');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "00000000-0000-4000-8000-00000000dead", "count": 1}]')$$, :s1),
  'P0001', 'invalid_lines', 'un precio que no existe se rechaza');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "%s", "count": 0}]')$$, :s1, :single::uuid),
  'P0001', 'invalid_lines', 'cantidad 0 se rechaza');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "%s", "count": 1}]')$$, :s_started, :single::uuid),
  'P0001', 'session_past', 'no se reserva una clase que ya empezó');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "%s", "count": 1}]')$$, :s_soon, :single::uuid),
  'P0001', 'no_credits_too_late', 'sin créditos a menos de 2 h no da el tiempo');
select throws_ok($$select * from public.create_payment_request(array[]::uuid[], '[]')$$,
  'P0001', 'invalid_sessions', 'sin clases no hay pedido');
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid, %L::uuid], '[]')$$, :s1, :s1),
  'P0001', 'invalid_sessions', 'una clase repetida se rechaza');

-- ===== Beto pide 2 clases y paga el pack de 4
create temp table beto_request on commit drop as
  select * from public.create_payment_request(array[:s1::uuid, :s2::uuid],
    format('[{"option_id": "%s", "count": 1}]', :pack4)::jsonb);
grant select on beto_request to authenticated;
select is((select pending_count from beto_request), 2, 'las 2 reservas quedan pendientes');
reset role;
select is((select total_ars from public.payment_request where id = (select request_id from beto_request)),
  110000, 'el total sale de los precios de la base');
select is((select count(*)::int from public.booking where payment_request_id = (select request_id from beto_request) and status = 'pending'),
  2, 'con el lugar guardado');
select is((select count(*)::int from public.staff_notification where booking_id in
  (select id from public.booking where payment_request_id = (select request_id from beto_request))),
  2, 'el profe recibe los avisos');

-- El profe cambia el precio después: el monto del pedido no se mueve.
update public.price_option set price_ars = 99000 where id = :pack4::uuid;
select is((select total_ars from public.payment_request where id = (select request_id from beto_request)),
  110000, 'cambiar precios después no cambia lo que debe');

-- ===== lo que ve cada uno
select pg_temp.login(:beto);
select is((select total_ars from public.get_my_payment_requests('estudio-gumi')), 110000, 'el alumno ve su pedido');
select is((select payment_key from public.get_my_payment_requests('estudio-gumi')), 'gumi.estudio',
  'y los datos para pagar');
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_payment_requests('estudio-gumi')), 0,
  'otro alumno no ve pedidos ajenos');
select throws_ok(format($$select public.confirm_payment_request(%L::uuid)$$, (select request_id from beto_request)),
  '42501', 'forbidden', 'un alumno no confirma pagos');
reset role;

select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_pending_payment_requests(:biz)), 1, 'el profe ve 1 pedido esperando pago');
select is((select jsonb_array_length(bookings) from public.get_pending_payment_requests(:biz)), 2, 'con sus 2 clases');
select is((select count(*)::int from public.get_pending_requests(:biz)), 0,
  'las reservas del pedido no se mezclan con las solicitudes sueltas');
select throws_ok(format($$select public.approve_pending_booking(%L::uuid, 4)$$,
  (select id from public.booking where payment_request_id = (select request_id from beto_request) limit 1)),
  'P0001', 'has_payment_request', 'una reserva del pedido no se aprueba suelta');

-- ===== confirmar el pago
select lives_ok(format($$select public.confirm_payment_request(%L::uuid)$$, (select request_id from beto_request)),
  'el profe confirma el pago');
reset role;
select is((select count(*)::int from public.booking where payment_request_id = (select request_id from beto_request) and status = 'confirmed'),
  2, 'las reservas quedan confirmadas');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto::uuid), 2,
  'se cargaron 4 créditos y se gastaron 2');
select is((select count(*)::int from public.credit_pack where user_id = :beto::uuid and quantity = 4
  and expires_at > now() + interval '44 days'), 1, 'el pack vence a los 45 días del pack comprado');
select pg_temp.login(:teacher);
select throws_ok(format($$select public.confirm_payment_request(%L::uuid)$$, (select request_id from beto_request)),
  'P0001', 'not_pending', 'no se confirma dos veces');
reset role;

-- ===== Ana tiene 4 créditos: se usan primero y solo paga lo que falta
select pg_temp.login(:ana);
select throws_ok(format($$select * from public.create_payment_request(array[%L::uuid], '[{"option_id": "%s", "count": 1}]')$$, :s1, :single::uuid),
  'P0001', 'payment_not_needed', 'si los créditos alcanzan no se paga');
create temp table ana_all_credits on commit drop as
  select * from public.create_payment_request(array[:s1::uuid, :s2::uuid, :s3::uuid], '[]');
grant select on ana_all_credits to authenticated;
select is((select confirmed_count from ana_all_credits), 3, 'con créditos de sobra se confirma todo');
select is((select request_id from ana_all_credits), null, 'y no se crea pedido de pago');
reset role;
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :ana::uuid), 1,
  'a Ana le queda 1 crédito');

-- Pide 3 clases más con 1 crédito: la más cercana lo usa y las otras 2 se pagan con 2 sueltas.
select pg_temp.login(:ana);
create temp table ana_mixed on commit drop as
  select * from public.create_payment_request(array[:s6::uuid, :s5::uuid, :s4::uuid],
    format('[{"option_id": "%s", "count": 2}]', :single)::jsonb);
grant select on ana_mixed to authenticated;
select is((select confirmed_count || '/' || pending_count from ana_mixed), '1/2', '1 con crédito y 2 pendientes de pago');
reset role;
select is((select total_ars from public.payment_request where id = (select request_id from ana_mixed)), 60000,
  'paga solo lo que falta');
select is((select status::text from public.booking where session_id = :s6::uuid and user_id = :ana::uuid), 'confirmed',
  'la clase más cercana usó el crédito');

-- ===== rechazar libera los lugares
select pg_temp.login(:teacher);
select lives_ok(format($$select public.reject_payment_request(%L::uuid)$$, (select request_id from ana_mixed)),
  'el profe rechaza el pedido');
reset role;
select is((select count(*)::int from public.booking where payment_request_id = (select request_id from ana_mixed) and status = 'cancelled'),
  2, 'las reservas pendientes se cancelan');
select is((select status::text from public.payment_request where id = (select request_id from ana_mixed)), 'rejected',
  'el pedido queda rechazado');

-- ===== la regla de 2 h: un pedido sin reservas pendientes ya no está abierto
select pg_temp.login(:ana);
create temp table ana_late on commit drop as
  select * from public.create_payment_request(array[:s5::uuid, :s4::uuid],
    format('[{"option_id": "%s", "count": 2}]', :single)::jsonb);
grant select on ana_late to authenticated;
reset role;
update public.class_session set starts_at = now() + interval '1 hour', ends_at = now() + interval '2 hours'
where id in (:s5::uuid, :s4::uuid);
select is(public.release_stale_pending_bookings(), 2, 'el job libera las pendientes a 2 h de la clase');
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_payment_requests('estudio-gumi')), 0, 'el alumno ya no lo ve abierto');
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_pending_payment_requests(:biz)), 0, 'el profe tampoco');
select throws_ok(format($$select public.confirm_payment_request(%L::uuid)$$, (select request_id from ana_late)),
  'P0001', 'nothing_pending', 'no se confirma un pedido sin reservas vigentes');
reset role;

select finish();
rollback;
