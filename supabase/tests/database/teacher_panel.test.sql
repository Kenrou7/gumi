-- Panel del profe: aprobar/rechazar con pack, ajustes manuales, sobrecupo, asistencia
-- y consultas. Todo movimiento de créditos queda en el ledger; el alumno no puede usar nada.
begin;
select plan(42);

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
\set s_future '''00000000-0000-4000-8000-0000000000f1'''
\set s_full '''00000000-0000-4000-8000-0000000000f2'''
\set s_started '''00000000-0000-4000-8000-0000000000f3'''
\set s_soon '''00000000-0000-4000-8000-0000000000f4'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_future, :biz, :instr, 'Futura', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_full, :biz, :instr, 'Llena', now() + interval '4 days', now() + interval '4 days 1 hour', 1),
  (:s_started, :biz, :instr, 'Empezada', now() - interval '10 minutes', now() + interval '50 minutes', 5),
  (:s_soon, :biz, :instr, 'Mañana', now() + interval '1 day', now() + interval '1 day 1 hour', 5);

-- Beto sin créditos tiene una solicitud pendiente en la clase futura y otra en la llena.
-- Ana (con pack del seed) ocupa el único lugar de la clase llena.
insert into public.booking (id, business_id, session_id, user_id, status) values
  ('00000000-0000-4000-8000-0000000000e1', :biz, :s_future, :beto, 'pending'),
  ('00000000-0000-4000-8000-0000000000e2', :biz, :s_soon, :beto, 'pending'),
  ('00000000-0000-4000-8000-0000000000e3', :biz, :s_full, :ana, 'confirmed'),
  ('00000000-0000-4000-8000-0000000000e4', :biz, :s_started, :ana, 'confirmed');

-- ===== el alumno no puede usar nada de esto
select pg_temp.login(:ana);
select throws_ok($$select public.approve_pending_booking('00000000-0000-4000-8000-0000000000e1', 4)$$,
  '42501', 'forbidden', 'un alumno no puede aprobar solicitudes');
select throws_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 5, 'x')$$,
  '42501', 'forbidden', 'un alumno no puede ajustarse créditos');
select throws_ok($$select * from public.get_students_overview('00000000-0000-4000-8000-000000000001')$$,
  '42501', 'forbidden', 'un alumno no ve la lista de alumnos');
select throws_ok($$select public.mark_attendance('00000000-0000-4000-8000-0000000000e4', true)$$,
  '42501', 'forbidden', 'un alumno no marca asistencia');
reset role;

-- ===== solicitudes
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_pending_requests(:biz)), 2, 'bandeja: 2 solicitudes pendientes');
select is((select full_name from public.get_pending_requests(:biz) limit 1), 'Beto Alumno', 'la bandeja trae el nombre del alumno');

select lives_ok($$select public.approve_pending_booking('00000000-0000-4000-8000-0000000000e1', 4, 15)$$,
  'aprobar con pack (4 créditos, 15 días)');
select is((select status from public.booking where id = '00000000-0000-4000-8000-0000000000e1'),
  'confirmed'::public.booking_status, 'la reserva pasa a confirmada');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 3,
  'el saldo es 4 cargados - 1 de la reserva');
select is((select count(*)::int from public.credit_ledger where user_id = :beto and reason = 'pack_load' and delta = 4), 1,
  'la carga del pack queda en el ledger');
select is((select count(*)::int from public.credit_ledger where booking_id = '00000000-0000-4000-8000-0000000000e1' and delta = -1), 1,
  'el descuento queda ligado a la reserva');
select ok((select expires_at from public.credit_pack where user_id = :beto)
          between now() + interval '14 days 23 hours' and now() + interval '15 days 1 hour', 'el pack vence a los 15 días');
select throws_ok($$select public.approve_pending_booking('00000000-0000-4000-8000-0000000000e1', 4)$$,
  'P0001', 'not_pending', 'no se aprueba dos veces');
select throws_ok($$select public.approve_pending_booking('00000000-0000-4000-8000-0000000000e2', 0)$$,
  'P0001', 'invalid_quantity', 'cantidad inválida');
select is((select count(*)::int from public.credit_pack where user_id = :beto), 1, 'una aprobación fallida no deja packs');

select lives_ok($$select public.reject_pending_booking('00000000-0000-4000-8000-0000000000e2')$$, 'rechazar solicitud');
select is((select status from public.booking where id = '00000000-0000-4000-8000-0000000000e2'),
  'cancelled'::public.booking_status, 'el rechazo libera el lugar');
select throws_ok($$select public.reject_pending_booking('00000000-0000-4000-8000-0000000000e2')$$,
  'P0001', 'not_pending', 'no se rechaza algo ya resuelto');

-- ===== ajustes manuales
select lives_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', -2, 'Faltó y no avisó')$$,
  'restar 2 créditos con motivo');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 1, 'el saldo baja a 1');
select is((select note from public.credit_ledger where reason = 'manual_adjustment' and user_id = :beto limit 1),
  'Faltó y no avisó', 'el motivo queda en el ledger');
select throws_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', -5, 'de más')$$,
  'P0001', 'insufficient_credits', 'no se puede restar más de lo que tiene');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 1,
  'el ajuste fallido no deja movimientos parciales');
select throws_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', -1, '  ')$$,
  'P0001', 'note_required', 'el motivo es obligatorio al restar');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 1,
  'restar sin motivo no mueve el saldo');
select lives_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', 1, null)$$,
  'sumar sin motivo se puede');
select is((select count(*)::int from public.credit_ledger where user_id = :beto and delta = 1 and note is null), 1,
  'sumar sin motivo deja la nota vacía');
select lives_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', -1, 'Se arrepintió')$$,
  'quitar con motivo deshace el crédito sin motivo');
select lives_ok($$select public.adjust_credits('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', 3, 'Regalo')$$,
  'sumar créditos con motivo');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 4, 'el saldo sube a 4');

-- ===== sobrecupo
select lives_ok($$select public.add_over_capacity('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000b2')$$,
  'anotar por encima del cupo (clase llena)');
select is((select count(*)::int from public.booking where session_id = :s_full and status = 'confirmed'), 2,
  'hay más reservas que el cupo');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 3, 'descontó 1 crédito');
select throws_ok($$select public.add_over_capacity('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000b2')$$,
  'P0001', 'already_booked', 'no se anota dos veces');

-- ===== asistencia
select throws_ok($$select public.mark_attendance('00000000-0000-4000-8000-0000000000e3', true)$$,
  'P0001', 'session_not_started', 'no se marca asistencia de una clase que no empezó');
select lives_ok($$select public.mark_attendance('00000000-0000-4000-8000-0000000000e4', true)$$, 'marcar presente');
select is((select status from public.booking where id = '00000000-0000-4000-8000-0000000000e4'),
  'attended'::public.booking_status, 'queda attended');

-- ===== consultas
select is((select credits from public.get_students_overview(:biz) where user_id = :beto), 3,
  'la lista de alumnos muestra el saldo vigente');
select is((select count(*)::int from public.get_session_roster(:s_full)), 2, 'la clase muestra quién viene');
select is((select credits from public.get_session_roster(:s_full) where user_id = :beto), 3,
  'la lista de la clase muestra los créditos de cada anotado');
select is((select count(*)::int from public.get_sessions_attendees(:biz, array[:s_full, :s_started]::uuid[])), 3,
  'la agenda trae los anotados de varias clases juntas');
select pg_temp.login(:ana);
select throws_ok($$select * from public.get_sessions_attendees('00000000-0000-4000-8000-000000000001', array['00000000-0000-4000-8000-0000000000f2']::uuid[])$$,
  '42501', 'forbidden', 'un alumno no ve los anotados de la agenda');

select * from finish();
rollback;
