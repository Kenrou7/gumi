-- Reserva con créditos: confirmada con crédito, pendiente sin créditos, pack vencido,
-- clase llena/pasada/cancelada, pack que vence primero y liberación de pendientes.
begin;
select plan(31);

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

-- ===== reservar sin haberse sumado antes
\set carla '''00000000-0000-4000-8000-0000000000c1'''
\set diego '''00000000-0000-4000-8000-0000000000c2'''
\set eva '''00000000-0000-4000-8000-0000000000c3'''
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :carla, 'authenticated', 'authenticated', 'carla@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :diego, 'authenticated', 'authenticated', 'diego@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :eva, 'authenticated', 'authenticated', 'eva@gumi.test');
insert into public.profile (user_id, full_name) values (:carla, 'Carla Nueva'), (:diego, 'Diego Nuevo');
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;
-- Diego ya era alumno y el profe lo bloqueó.
insert into public.membership (business_id, user_id, full_name, status) values (:biz, :diego, 'Diego Nuevo', 'blocked');

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f7', :biz, :instr, 'Abierta', now() + interval '7 days', now() + interval '7 days 1 hour', 5);

select pg_temp.login(:carla);
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f7')), 'pending'::public.booking_status,
  'un alumno sin membresía reserva y queda pendiente (sin créditos)');
reset role;
select is((select status from public.membership where business_id = :biz and user_id = :carla), 'active'::public.membership_status,
  'reservar lo suma como alumno activo, con su nombre de perfil');

select pg_temp.login(:carla);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f3')$$, 'P0001', 'session_past',
  'un miembro recién sumado sigue las reglas normales');

select pg_temp.login(:diego);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$, 'P0001', 'membership_blocked',
  'un alumno bloqueado no puede reservar');

select pg_temp.login(:eva);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$, 'P0001', 'profile_required',
  'sin perfil no se puede reservar');

select pg_temp.login(:teacher);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$, 'P0001', 'staff_cannot_book',
  'el profe no reserva como alumno en su comercio');

-- un error en la reserva deshace el alta: Eva con perfil, clase pasada, sigue sin membresía
reset role;
insert into public.profile (user_id, full_name) values (:eva, 'Eva Nueva');
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;
select pg_temp.login(:eva);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f3')$$, 'P0001', 'session_past',
  'clase pasada para alguien nuevo: rechazada');
reset role;
select is((select count(*)::int from public.membership where business_id = :biz and user_id = :eva), 0,
  'y no queda una membresía a medias');

-- límite de alumnos del plan
insert into public.subscription (business_id, plan_id)
select :biz, id from public.plan where code = 'free'
on conflict do nothing;
-- Clientes activos = quienes recibieron o usaron créditos (Ana, del seed): con tope 1 queda lleno.
update public.plan set max_active_members = 1 where code = 'free';
select pg_temp.login(:eva);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f7')$$, 'P0001', 'member_limit_reached',
  'con el comercio lleno de alumnos, alguien nuevo no puede reservar');

select * from finish();
rollback;
