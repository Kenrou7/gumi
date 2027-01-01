-- Packs para varias personas (pareja): el cupo cuenta lugares, no reservas; un crédito alcanza
-- para todos los lugares de la reserva; cancelar libera todos los lugares y devuelve 1 crédito.
begin;
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(38);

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
\set s_big '''00000000-0000-4000-8000-0000000000e1'''
\set s_two '''00000000-0000-4000-8000-0000000000e2'''
\set s_one '''00000000-0000-4000-8000-0000000000e3'''
\set s_cancel '''00000000-0000-4000-8000-0000000000e4'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_big, :biz, :instr, 'Grande', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_two, :biz, :instr, 'Dos lugares', now() + interval '4 days', now() + interval '4 days 1 hour', 2),
  (:s_one, :biz, :instr, 'Un lugar', now() + interval '5 days', now() + interval '5 days 1 hour', 1),
  (:s_cancel, :biz, :instr, 'Para cancelar', now() + interval '6 days', now() + interval '6 days 1 hour', 2);

-- Ana: un pack de pareja (2 personas por clase) que vence antes que el de 4 del seed.
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by, people_per_class)
values ('00000000-0000-4000-8000-0000000000d5', :biz, :ana, 3, now() + interval '10 days', :teacher, 2);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :ana, '00000000-0000-4000-8000-0000000000d5', 3, 'pack_load', :teacher);

-- ===== reservar con acompañante
select pg_temp.login(:ana);
select is((select status from public.book_session(:s_big, 2, '  Juan  ')), 'confirmed'::public.booking_status,
  'con un pack de pareja se reserva por dos y queda confirmada');
select is((select seats from public.booking where user_id = :ana and session_id = :s_big), 2, 'la reserva ocupa 2 lugares');
select is((select companion_name from public.booking where user_id = :ana and session_id = :s_big), 'Juan',
  'guarda el nombre del acompañante sin espacios sobrantes');
select is((select count(*)::int from public.credit_ledger where booking_id is not null and reason = 'booking'), 1,
  'gasta un solo crédito por los dos lugares');
select is((select pack_id from public.credit_ledger where booking_id is not null and reason = 'booking'),
  '00000000-0000-4000-8000-0000000000d5'::uuid, 'el crédito sale del pack de pareja');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_big), 3,
  'los lugares libres cuentan lugares (5 - 2)');
select is((select max_seats from public.get_my_bookings('estudio-gumi') where session_id = :s_big), 2,
  'la app sabe que esta reserva deja ir a 2 personas');

-- ===== un solo lugar con el pack de pareja
select is((select status from public.book_session(:s_two)), 'confirmed'::public.booking_status,
  'puede ir uno solo con el crédito del pack de pareja');
select is((select seats from public.booking where user_id = :ana and session_id = :s_two), 1, 'y ocupa 1 lugar');
select is((select count(*)::int from public.credit_ledger where reason = 'booking' and user_id = :ana
           and pack_id = '00000000-0000-4000-8000-0000000000d5'), 2, 'el crédito se gasta igual');

-- ===== cupo con varios lugares
-- s_two (cupo 2) ya tiene 1 lugar de Ana: Beto con pack de pareja no entra con 2, sí con 1.
reset role;
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by, people_per_class)
values ('00000000-0000-4000-8000-0000000000d6', :biz, :beto, 2, now() + interval '10 days', :teacher, 2);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :beto, '00000000-0000-4000-8000-0000000000d6', 2, 'pack_load', :teacher);
select pg_temp.login(:beto);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e2', 2, 'Luz')$$,
  'P0001', 'session_full', 'queda 1 lugar libre: una pareja no entra');
select is((select count(*)::int from public.booking where user_id = :beto), 0, 'y no deja una reserva a medias');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where pack_id = '00000000-0000-4000-8000-0000000000d6'), 2,
  'ni gasta el crédito');
select is((select status from public.book_session(:s_two)), 'confirmed'::public.booking_status,
  'sí entra uno solo en el último lugar');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_two), 0, 'la clase queda llena');

-- ===== validaciones
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e1', 0)$$,
  'P0001', 'invalid_seats', 'cero lugares: rechazado');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e1', 11)$$,
  'P0001', 'invalid_seats', 'más de 10 lugares: rechazado');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e1', 1, 'Solo')$$,
  'P0001', 'invalid_seats', 'un acompañante sin lugar extra: rechazado');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e1', 3, 'Ana')$$,
  'P0001', 'no_pack_for_seats', 'tres personas con un pack de pareja: rechazado');

-- Carla no tiene pack para varias personas: no puede reservar dos lugares.
reset role;
\set carla '''00000000-0000-4000-8000-0000000000c1'''
insert into auth.users (instance_id, id, aud, role, email)
values ('00000000-0000-0000-0000-000000000000', :carla, 'authenticated', 'authenticated', 'carla@gumi.test');
insert into public.profile (user_id, full_name) values (:carla, 'Carla Nueva');
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;
select pg_temp.login(:carla);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000e1', 2)$$,
  'P0001', 'no_pack_for_seats', 'sin pack para varias personas no se reservan dos lugares');
select is((select count(*)::int from public.get_my_bookings('estudio-gumi')), 0, 'Carla todavía no tiene reservas');

-- ===== cancelar libera todos los lugares y devuelve 1 crédito
select pg_temp.login(:ana);
select is((select status from public.book_session(:s_cancel, 2, 'Juan')), 'confirmed'::public.booking_status, 'reserva para cancelar');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_cancel), 0, 'ocupa los 2 lugares');
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000e4'))$$,
  'cancela la reserva');
select is((select spots_left from public.get_public_schedule('estudio-gumi') where session_id = :s_cancel), 2,
  'se liberan los dos lugares');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where pack_id = '00000000-0000-4000-8000-0000000000d5'), 1,
  'devuelve un solo crédito (3 - 3 reservas + 1)');

-- ===== el profe de la clase ve con quién va; el alumno solo lo suyo
select pg_temp.login(:teacher);
select is((select companion_name from public.get_session_roster(:s_big) where user_id = :ana), 'Juan',
  'el profe ve el acompañante y los lugares');
select is((select seats from public.get_session_roster(:s_big) where user_id = :ana), 2, 'y cuántos lugares ocupa');

-- ===== sumar acompañante a una reserva ya hecha (por el resumen de compra o una solicitud aprobada)
select pg_temp.login(:beto);
select is((select status from public.book_session(:s_big)), 'confirmed'::public.booking_status,
  'Beto reserva solo con su pack de pareja');
select lives_ok($$select public.set_booking_seats((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b2' and session_id = '00000000-0000-4000-8000-0000000000e1'), 2, 'Luz')$$,
  'después suma a su acompañante');
select throws_ok($$select public.set_booking_seats((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b2' and session_id = '00000000-0000-4000-8000-0000000000e1'), 3)$$,
  'P0001', 'seats_not_allowed', 'no puede pasar de las personas por clase de su pack');
select throws_ok($$select public.set_booking_seats((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b2' and session_id = '00000000-0000-4000-8000-0000000000e2'), 2)$$,
  'P0001', 'session_full', 'ni sumar lugares si la clase no los tiene');

-- ===== compra por transferencia del pack de pareja (se elige a mano y el comprobante lo nombra)
reset role;
\set s_pay '''00000000-0000-4000-8000-0000000000e5'''
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values (:s_pay, :biz, :instr, 'Con pago', now() + interval '8 days', now() + interval '8 days 1 hour', 5);
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values (:biz, 'gumi.estudio', 'Profe Gumi', '5491155551234');
insert into public.price_option (id, business_id, kind, quantity, price_ars, validity_days, name, people_per_class)
values ('00000000-0000-4000-8000-0000000000c9', :biz, 'pack', 2, 50000, 30, 'Pack Pareja', 2);

select pg_temp.login(:carla);
select lives_ok($$select * from public.create_payment_request(
  array['00000000-0000-4000-8000-0000000000e5'::uuid],
  '[{"option_id": "00000000-0000-4000-8000-0000000000c9", "count": 1}]')$$,
  'Carla compra el Pack Pareja');
select throws_ok($$select public.set_booking_seats((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000c1' and session_id = '00000000-0000-4000-8000-0000000000e5'), 2)$$,
  'P0001', 'not_confirmed', 'con la reserva pendiente todavía no suma lugares');
select is((select lines -> 0 ->> 'name' from public.payment_request where user_id = :carla), 'Pack Pareja',
  'el pedido guarda el nombre del pack');
select pg_temp.login(:teacher);
select lives_ok($$select public.confirm_payment_request((select id from public.payment_request
  where user_id = '00000000-0000-4000-8000-0000000000c1'))$$, 'el profe confirma el pago');
select pg_temp.login(:carla);
select is((select max_seats from public.get_my_bookings('estudio-gumi') where session_id = :s_pay), 2,
  'la reserva quedó pagada con un pack de dos personas');
select lives_ok($$select public.set_booking_seats((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000c1' and session_id = '00000000-0000-4000-8000-0000000000e5'), 2, 'Pedro')$$,
  'confirmada, suma a su acompañante');

select * from finish();
rollback;
