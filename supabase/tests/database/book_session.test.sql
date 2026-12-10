-- Reserva con créditos: confirmada con crédito, pendiente sin créditos, pack vencido,
-- clase llena/pasada/cancelada, pack que vence primero y liberación de pendientes.
begin;
select plan(22);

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

-- Sesiones de prueba (como superusuario).
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Chica', now() + interval '4 days', now() + interval '4 days 1 hour', 1),
  ('00000000-0000-4000-8000-0000000000f3', :biz, :instr, 'Pasada', now() - interval '1 hour', now() + interval '1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f4', :biz, :instr, 'Cancelada', now() + interval '5 days', now() + interval '5 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f5', :biz, :instr, 'Inminente', now() + interval '1 hour', now() + interval '2 hours', 5),
  ('00000000-0000-4000-8000-0000000000f6', :biz, :instr, 'Otra', now() + interval '6 days', now() + interval '6 days 1 hour', 5);
update public.class_session set status = 'cancelled' where id = '00000000-0000-4000-8000-0000000000f4';

-- Ana (seed) tiene un pack de 4 que vence en 30 días. Le sumamos uno que vence antes.
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
values ('00000000-0000-4000-8000-0000000000d1', :biz, :ana, 2, now() + interval '5 days', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :ana, '00000000-0000-4000-8000-0000000000d1', 2, 'pack_load', :teacher);
-- Un pack vencido con saldo (no debe usarse).
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
values ('00000000-0000-4000-8000-0000000000d2', :biz, :ana, 3, now() - interval '1 day', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :ana, '00000000-0000-4000-8000-0000000000d2', 3, 'pack_load', :teacher);

-- ===== con créditos
select pg_temp.login(:ana);
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f1')), 'confirmed'::public.booking_status,
  'con créditos vigentes la reserva queda confirmada');
select is((select delta from public.credit_ledger where reason = 'booking' and user_id = :ana
           and pack_id = '00000000-0000-4000-8000-0000000000d1'), -1,
  'descuenta 1 del pack que vence primero');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger
           where pack_id = '00000000-0000-4000-8000-0000000000d2'), 3,
  'el pack vencido no se toca');
select is((select count(*)::int from public.credit_ledger where booking_id is not null and reason = 'booking'), 1,
  'el movimiento queda en el ledger ligado a la reserva');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$, 'P0001', 'already_booked',
  'no se puede reservar dos veces la misma clase');
select is((select count(*)::int from public.credit_ledger where reason = 'booking'), 1,
  'la reserva repetida no gasta otro crédito');

-- el pack con vencimiento cercano se agota antes de pasar al otro
select lives_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f2')$$, 'segunda reserva ok');
select is((select count(*)::int from public.credit_ledger where reason = 'booking'
           and pack_id = '00000000-0000-4000-8000-0000000000d1'), 2, 'sigue gastando el pack que vence primero');
select lives_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f6')$$, 'tercera reserva ok');
select is((select count(*)::int from public.credit_ledger l join public.credit_pack p on p.id = l.pack_id
           where l.reason = 'booking' and p.quantity = 4), 1, 'agotado el primero pasa al siguiente pack vigente');

-- ===== errores
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f3')$$, 'P0001', 'session_past',
  'clase pasada: rechazada');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f4')$$, 'P0001', 'session_cancelled',
  'clase cancelada: rechazada');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-000000000999')$$, 'P0002', 'session_not_found',
  'clase inexistente');

-- ===== sin créditos: Beto
select pg_temp.login(:beto);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f2')$$, 'P0001', 'session_full',
  'clase llena: rechazada');
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f1')), 'pending'::public.booking_status,
  'sin créditos queda pendiente');
select is((select count(*)::int from public.credit_ledger where user_id = :beto), 0, 'la pendiente no mueve el ledger');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f5')$$, 'P0001', 'no_credits_too_late',
  'sin créditos y a menos de 2h: rechazada');

-- aviso al profe
select is((select count(*)::int from public.staff_notification), 0, 'el alumno no ve los avisos del profe');
select pg_temp.login(:teacher);
select is((select count(*)::int from public.staff_notification where kind = 'pending_booking' and user_id = :beto), 1,
  'el profe recibe el aviso de la reserva pendiente');

-- la pendiente ocupa lugar: en una clase de 1 lugar con una pendiente no entra otro
reset role;
update public.class_session set capacity = 1 where id = '00000000-0000-4000-8000-0000000000f6';
select pg_temp.login(:beto);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f6')$$, 'P0001', 'session_full',
  'una clase con el cupo tomado por una reserva viva rechaza a otro alumno');

-- ===== liberación de pendientes
reset role;
update public.class_session set starts_at = now() + interval '90 minutes', ends_at = now() + interval '150 minutes'
where id = '00000000-0000-4000-8000-0000000000f1';
select is(public.release_stale_pending_bookings(), 1, 'a menos de 2h libera las pendientes (y solo las pendientes)');
select is((select status from public.booking where user_id = :ana
           and session_id = '00000000-0000-4000-8000-0000000000f1'), 'confirmed'::public.booking_status,
  'las confirmadas no se liberan');

select * from finish();
rollback;
