-- Cancelación del alumno: devuelve el crédito dentro de la ventana, rechaza fuera de ella o
-- con la cancelación desactivada, suelta pendientes; mis turnos e historial del profe.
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

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Cerca', now() + interval '5 hours', now() + interval '6 hours', 5),
  ('00000000-0000-4000-8000-0000000000f3', :biz, :instr, 'Otra lejos', now() + interval '4 days', now() + interval '4 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f4', :biz, :instr, 'Pasada', now() - interval '2 hours', now() - interval '1 hour', 5);

select pg_temp.login(:ana);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');
select * from public.book_session('00000000-0000-4000-8000-0000000000f2');
select * from public.book_session('00000000-0000-4000-8000-0000000000f3');
-- Pasada la gracia para deshacer (ver undo_booking.test.sql) rige la ventana del comercio.
reset role;
update public.booking set created_at = now() - interval '1 hour' where user_id = :ana;
select pg_temp.login(:ana);

-- ===== dentro de la ventana
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f1'))$$,
  'cancelar con más de 24h de anticipación funciona');
select is((select status from public.booking where session_id = '00000000-0000-4000-8000-0000000000f1'
           and user_id = :ana), 'cancelled'::public.booking_status, 'la reserva queda cancelada');
select is((select sum(delta)::int from public.credit_ledger l join public.booking bk on bk.id = l.booking_id
           where bk.session_id = '00000000-0000-4000-8000-0000000000f1'), 0,
  'el crédito vuelve (reserva -1, devolución +1)');
select is((select count(*)::int from public.credit_ledger where reason = 'cancel_refund' and user_id = :ana), 1,
  'queda un movimiento cancel_refund en el ledger');
select throws_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f1'))$$,
  'P0001', 'booking_not_cancellable', 'cancelar dos veces no devuelve otro crédito');

-- ===== fuera de la ventana
select throws_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f2'))$$,
  'P0001', 'cancellation_too_late', 'a menos de 24h no se puede cancelar');
select is((select status from public.booking where session_id = '00000000-0000-4000-8000-0000000000f2'
           and user_id = :ana), 'confirmed'::public.booking_status, 'la reserva sigue confirmada');

-- ===== desactivada
reset role;
update public.business set cancellation_enabled = false where id = :biz;
select pg_temp.login(:ana);
select throws_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f3'))$$,
  'P0001', 'cancellation_disabled', 'con la cancelación desactivada no se puede cancelar una confirmada');
select is((select cancel_deadline from public.get_my_bookings((select slug from public.business where id = :biz))
           where session_id = '00000000-0000-4000-8000-0000000000f3'), null,
  'mis turnos: sin límite cuando está desactivada');

-- ===== ajenas / pendientes
select pg_temp.login(:beto);
select throws_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f3'))$$,
  'P0002', 'booking_not_found', 'no se puede cancelar la reserva de otro alumno');
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f3')), 'pending'::public.booking_status,
  'Beto reserva sin créditos: pendiente');
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b2' and session_id = '00000000-0000-4000-8000-0000000000f3'))$$,
  'una pendiente se puede soltar aunque la cancelación esté desactivada');
select is((select count(*)::int from public.credit_ledger where user_id = :beto), 0, 'soltar una pendiente no mueve el ledger');

-- ===== mis turnos
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_bookings((select slug from public.business where id = :biz))), 3,
  'mis turnos lista solo las reservas de Ana');
reset role;
update public.business set cancellation_enabled = true where id = :biz;
select pg_temp.login(:ana);
select ok((select cancel_deadline from public.get_my_bookings((select slug from public.business where id = :biz))
           where session_id = '00000000-0000-4000-8000-0000000000f3')
          = (select starts_at - interval '24 hours' from public.class_session
             where id = '00000000-0000-4000-8000-0000000000f3'),
  'el límite para cancelar es 24h antes de la clase');

-- ===== historial del profe
reset role;
insert into public.booking (business_id, session_id, user_id, status)
values (:biz, '00000000-0000-4000-8000-0000000000f4', :ana, 'attended'),
       (:biz, '00000000-0000-4000-8000-0000000000f4', :beto, 'no_show');
select pg_temp.login(:teacher);
select is((select attended || '/' || no_show || '/' || booked from public.get_session_history(:biz)
           where session_id = '00000000-0000-4000-8000-0000000000f4'), '1/1/2',
  'el historial cuenta asistencias, ausencias y reservas');
select pg_temp.login(:ana);
select throws_ok($$select * from public.get_session_history('00000000-0000-4000-8000-000000000001')$$, '42501', 'forbidden',
  'un alumno no ve el historial del comercio');

select * from finish();
rollback;
