-- Avisos (campana): se crean en la misma transacción que la acción, llegan solo a quien
-- corresponde (el nombre del alumno, solo al profe de esa clase) y cada uno lee y marca solo los suyos.
begin;
select plan(38);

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
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;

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

-- ===== Alumno nuevo: al staff del comercio (con el nombre), nunca a alumnas
\set gina '''00000000-0000-4000-8000-0000000000b9'''
\set s_full '''00000000-0000-4000-8000-0000000000f6'''
\set pack_ok '''00000000-0000-4000-8000-000000000061'''
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :gina, 'authenticated', 'authenticated', 'gina@gumi.test');
insert into public.membership (business_id, user_id, full_name) values (:biz, :gina, 'Gina Nueva');
select is((select count(*)::int from public.notification where kind::text = 'new_student' and data ->> 'member_user_id' = :gina::text), 2,
  'el dueño/profe y la otra profe reciben "alumno nuevo" (una vez cada uno)');
select is(pg_temp.kinds_of(:beto) @> array['new_student'], false, 'las alumnas no reciben avisos de alumnos nuevos');
select pg_temp.login(:eva);
select is((select actor_name from public.get_my_notifications(50) where kind::text = 'new_student'), 'Gina Nueva',
  'el staff ve el nombre de la alumna nueva');
select pg_temp.logout();
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b8', 'authenticated', 'authenticated', 'b8@gumi.test');
insert into public.membership (business_id, user_id, full_name, status)
values (:biz, '00000000-0000-4000-8000-0000000000b8', 'Alumno eliminado', 'blocked');
select is((select count(*)::int from public.notification where kind::text = 'new_student'), 2,
  'una membresía bloqueada (cuenta eliminada) no avisa');

-- ===== Créditos cargados: solo el ajuste manual del profe, a la alumna
select pg_temp.login(:teacher);
select public.adjust_credits(:biz, :gina, 5, 'Regalo de bienvenida', 30);
select pg_temp.logout();
select is((select data ->> 'note' from public.notification where user_id = :gina and kind::text = 'credits_granted'),
  'Regalo de bienvenida', 'la alumna recibe el aviso de créditos cargados con el motivo');
select is((select (data ->> 'quantity')::int from public.notification where user_id = :gina and kind::text = 'credits_granted'),
  5, 'el aviso lleva la cantidad');
select pg_temp.login(:teacher);
select public.adjust_credits(:biz, :gina, -2, 'Corrección', 30);
select pg_temp.logout();
select is((select count(*)::int from public.notification where user_id = :gina and kind::text = 'credits_granted'), 1,
  'restar créditos no avisa');
insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
values (:biz, :gina, 3, now() + interval '60 days', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
select :biz, :gina, id, 3, 'pack_load', :teacher from public.credit_pack where quantity = 3 and user_id = :gina;
select is((select count(*)::int from public.notification where user_id = :gina and kind::text = 'credits_granted'), 1,
  'una compra (pack_load) no avisa como carga manual');

-- ===== Clase llena: una vez, al llegar al cupo, al profe y sin nombres
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values (:s_full, :biz, :instr, 'Cupo chico', now() + interval '7 days', now() + interval '7 days 1 hour', 2);
insert into public.booking (business_id, session_id, user_id, status) values (:biz, :s_full, :gina, 'pending');
select is((select count(*)::int from public.notification where kind::text = 'class_full'), 0, 'con lugar libre no avisa');
insert into public.booking (business_id, session_id, user_id, status) values (:biz, :s_full, :ana, 'pending');
select is((select count(*)::int from public.notification where session_id = :s_full and kind::text = 'class_full' and user_id = :teacher), 1,
  'al llenarse la clase el profe recibe el aviso');
insert into public.booking (business_id, session_id, user_id, status) values (:biz, :s_full, :beto, 'pending');
select is((select count(*)::int from public.notification where session_id = :s_full and kind::text = 'class_full'), 1,
  'sobrecupo no repite el aviso, y no llega a otra profe');
select pg_temp.login(:teacher);
select is((select actor_name from public.get_my_notifications(50) where kind::text = 'class_full'), null,
  'el aviso de clase llena no lleva nombres');
select pg_temp.logout();

-- ===== Créditos por vencer: un aviso por pack, con días en fechas de Argentina
select set_config('test.today', ((now() at time zone 'America/Argentina/Buenos_Aires')::date)::text, true);
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by) values
  (:pack_ok, :biz, :gina, 4,
   ((current_setting('test.today')::date + 3) + time '23:59') at time zone 'America/Argentina/Buenos_Aires', :teacher),
  ('00000000-0000-4000-8000-000000000062', :biz, :gina, 4,
   ((current_setting('test.today')::date + 4) + time '00:01') at time zone 'America/Argentina/Buenos_Aires', :teacher),
  ('00000000-0000-4000-8000-000000000063', :biz, :gina, 4, now() + interval '2 days', :teacher),
  ('00000000-0000-4000-8000-000000000064', :biz, :gina, 4, now() - interval '1 day', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by) values
  (:biz, :gina, :pack_ok, 4, 'pack_load', :teacher),
  (:biz, :gina, '00000000-0000-4000-8000-000000000062', 4, 'pack_load', :teacher),
  (:biz, :gina, '00000000-0000-4000-8000-000000000064', 4, 'pack_load', :teacher);
-- El 63 vence pronto pero ya no tiene créditos (no hay ledger = saldo 0).
select is(public.notify_expiring_credit_packs(), 1, 'el job avisa solo el pack con saldo que vence dentro de los días configurados (fecha AR)');
select is((select data ->> 'pack_id' from public.notification where user_id = :gina and kind::text = 'credits_expiring'),
  :pack_ok::text, 'y es el que vence el día límite aunque sea a las 23:59');
select is(public.notify_expiring_credit_packs(), 0, 'correrlo de nuevo no duplica el aviso');
update public.app_setting set int_value = 4 where key = 'credit_expiry_notice_days';
select is(public.notify_expiring_credit_packs(), 1, 'el número de días sale de la base');

-- ===== Retención
update public.notification set created_at = now() - interval '91 days' where user_id = :ana;
select public.purge_old_notifications();
select is((select count(*)::int from public.notification where user_id = :ana), 0, 'se borran los avisos de más de 90 días');

select * from finish();
rollback;
