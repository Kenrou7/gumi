-- Avisos (campana): se crean en la misma transacción que la acción, llegan solo a quien
-- corresponde (el nombre del alumno, solo al profe de esa clase) y cada uno lee y marca solo los suyos.
begin;
select plan(22);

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

-- Tipos de aviso que tiene un usuario, ordenados.
create function pg_temp.kinds_of(p_user uuid) returns text[] language sql as $$
  select coalesce(array_agg(kind::text order by kind::text), '{}') from public.notification where user_id = p_user
$$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set eva '''00000000-0000-4000-8000-0000000000e1'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_req '''00000000-0000-4000-8000-0000000000f1'''
\set s_rej '''00000000-0000-4000-8000-0000000000f2'''
\set s_stale '''00000000-0000-4000-8000-0000000000f3'''
\set s_move '''00000000-0000-4000-8000-0000000000f4'''
\set s_cancel '''00000000-0000-4000-8000-0000000000f5'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :eva, 'authenticated', 'authenticated', 'eva@gumi.test');
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000013', :biz, :eva, 'Eva Profe');
insert into public.profile (user_id, full_name) values (:beto, 'Beto Alumno') on conflict (user_id) do nothing;

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_req,   :biz, :instr, 'Pide lugar',  now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_rej,   :biz, :instr, 'Se rechaza',  now() + interval '4 days', now() + interval '4 days 1 hour', 5),
  (:s_stale, :biz, :instr, 'Se libera',   now() + interval '90 minutes', now() + interval '150 minutes', 5),
  (:s_move,  :biz, :instr, 'Se mueve',    now() + interval '5 days', now() + interval '5 days 1 hour', 5),
  (:s_cancel, :biz, :instr, 'Se cancela', now() + interval '6 days', now() + interval '6 days 1 hour', 5);

-- Beto no tiene créditos: sus reservas quedan pendientes.
select pg_temp.login(:beto);
select public.book_session(:s_req);
select public.book_session(:s_rej);
select pg_temp.logout();
-- La de la clase por empezar se crea directo (book_session no deja pedir sin créditos tan tarde).
insert into public.booking (business_id, session_id, user_id, status) values (:biz, :s_stale, :beto, 'pending');

-- ===== Nueva solicitud: solo al profe de esa clase
select is((select count(*)::int from public.notification where user_id = :teacher and kind = 'new_request'), 3,
  'el profe de la clase recibe un aviso por cada solicitud pendiente');
select is(pg_temp.kinds_of(:eva), '{}'::text[], 'otra profe del comercio no recibe avisos de clases ajenas');
select is(pg_temp.kinds_of(:beto), '{}'::text[], 'el alumno no se avisa a sí mismo');

select pg_temp.login(:teacher);
select is((select actor_name from public.get_my_notifications(50) where session_id = :s_req and kind = 'new_request'),
  'Beto Alumno', 'el aviso al profe lleva el nombre del alumno');
select is((select count(*)::int from public.get_my_notifications(50)), 3, 'el profe ve sus avisos');
select is(public.get_unread_notification_count(), 3, 'tres sin leer');
select pg_temp.logout();

-- ===== Confirmar: aviso a la alumna
select pg_temp.login(:teacher);
select public.approve_pending_booking(
  (select id from public.booking where session_id = :s_req and user_id = :beto), 4, 30, 1);
select pg_temp.logout();
select is(pg_temp.kinds_of(:beto), array['booking_confirmed'], 'al aprobar el pago, la alumna recibe "reserva confirmada"');

-- ===== Rechazar: aviso a la alumna
select pg_temp.login(:teacher);
select public.reject_pending_booking((select id from public.booking where session_id = :s_rej and user_id = :beto));
select pg_temp.logout();
select ok((select 'payment_rejected' = any (pg_temp.kinds_of(:beto))), 'al rechazar, la alumna recibe "pago rechazado"');

-- ===== Liberada por no confirmarse a tiempo (job, sin usuario)
select public.release_stale_pending_bookings();
select ok((select 'booking_released' = any (pg_temp.kinds_of(:beto))), 'el job que libera lugares avisa a la alumna');
select is((select count(*)::int from public.notification where user_id = :teacher and kind = 'student_cancelled'), 0,
  'rechazar o liberar no genera aviso de "el alumno canceló"');

-- ===== Clase movida y clase cancelada: a cada alumna anotada
select pg_temp.login(:ana);
select public.book_session(:s_move);
select public.book_session(:s_cancel);
select pg_temp.logout();
insert into public.booking (business_id, session_id, user_id, status)
select :biz, :s_move, :beto, 'pending';

select pg_temp.login(:teacher);
select public.reschedule_class_session(:s_move, now() + interval '5 days 2 hours', 60, 5);
select pg_temp.logout();
select is((select count(*)::int from public.notification where session_id = :s_move and kind = 'class_rescheduled'), 2,
  'al mover la clase avisan todas las reservas vivas');
select ok((select data ? 'previous_starts_at' from public.notification where user_id = :ana and kind = 'class_rescheduled'),
  'el aviso de reprogramación guarda el horario anterior');

select pg_temp.login(:teacher);
select public.cancel_class_session(:s_cancel);
select pg_temp.logout();
select is((select count(*)::int from public.notification where user_id = :ana and kind = 'class_cancelled'), 1,
  'al cancelar la clase la alumna anotada recibe el aviso');
select is((select count(*)::int from public.notification where session_id = :s_cancel and kind = 'booking_cancelled'), 0,
  'y no se duplica con el aviso de reserva cancelada');

-- ===== La alumna cancela: aviso al profe, con "deshizo" dentro de la gracia
select pg_temp.login(:ana);
select public.cancel_booking((select id from public.booking where session_id = :s_move and user_id = :ana));
select pg_temp.logout();
select is((select (data ->> 'undone')::boolean from public.notification
           where user_id = :teacher and kind = 'student_cancelled'), true,
  'el profe recibe "el alumno canceló" y se indica que fue deshacer');
select is(pg_temp.kinds_of(:eva), '{}'::text[], 'otra profe del mismo comercio sigue sin ver nada');

-- ===== Marcar leído y privacidad entre cuentas
select pg_temp.login(:ana);
select is((select count(*)::int from public.notification), (select count(*)::int from public.notification where user_id = :ana),
  'por RLS la alumna lee solo sus avisos');
select public.mark_notification_read((select id from public.notification where user_id = :teacher limit 1));
select pg_temp.logout();
select is((select count(*)::int from public.notification where user_id = :teacher and read_at is not null), 0,
  'no se puede marcar leído un aviso ajeno');

select pg_temp.login(:ana);
select public.mark_notification_read((select id from public.get_my_notifications(50) limit 1));
select is(public.get_unread_notification_count(), (select count(*)::int from public.notification where user_id = :ana) - 1,
  'marcar uno baja el contador en uno');
select public.mark_all_notifications_read();
select is(public.get_unread_notification_count(), 0, 'marcar todo deja el contador en cero');
select throws_ok($$update public.notification set read_at = null$$, '42501', null,
  'el cliente no escribe la tabla directamente');
select pg_temp.logout();

-- ===== Retención
update public.notification set created_at = now() - interval '91 days' where user_id = :ana;
select public.purge_old_notifications();
select is((select count(*)::int from public.notification where user_id = :ana), 0, 'se borran los avisos de más de 90 días');

select * from finish();
rollback;
