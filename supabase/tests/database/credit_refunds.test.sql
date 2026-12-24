-- Créditos: qué pack se usa (next_usable_pack) y que cada devolución vuelve al pack del que salió
-- el crédito (cancelar clase, cancelar reserva, cancel_future_bookings), sin resucitar un pack vencido.
-- Datos del seed: Ana tiene un pack de 4, Beto no tiene créditos.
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
\set s_far '''00000000-0000-4000-8000-0000000000f1'''
\set s_far2 '''00000000-0000-4000-8000-0000000000f2'''
\set s_past '''00000000-0000-4000-8000-0000000000f3'''
\set s_cancelled '''00000000-0000-4000-8000-0000000000f4'''
\set s_live1 '''00000000-0000-4000-8000-0000000000f5'''
\set s_live2 '''00000000-0000-4000-8000-0000000000f6'''
\set pack_soon '''00000000-0000-4000-8000-0000000000d1'''
\set pack_old '''00000000-0000-4000-8000-0000000000d2'''
\set pack_pair '''00000000-0000-4000-8000-0000000000d3'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_far, :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_far2, :biz, :instr, 'Lejos 2', now() + interval '4 days', now() + interval '4 days 1 hour', 5),
  (:s_past, :biz, :instr, 'Pasada', now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 5),
  (:s_cancelled, :biz, :instr, 'Cancelada', now() + interval '5 days', now() + interval '5 days 1 hour', 5),
  (:s_live1, :biz, :instr, 'Viva 1', now() + interval '6 days', now() + interval '6 days 1 hour', 5),
  (:s_live2, :biz, :instr, 'Viva 2', now() + interval '7 days', now() + interval '7 days 1 hour', 5);
update public.class_session set status = 'cancelled' where id = :s_cancelled;

-- ===== next_usable_pack: Beto parte de cero
select is(public.next_usable_pack(:biz, :beto), null::uuid, 'sin ningún pack: no hay cuál usar');

insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by, people_per_class) values
  (:pack_soon, :biz, :beto, 2, now() + interval '5 days', :teacher, 1),
  (:pack_old, :biz, :beto, 3, now() - interval '1 day', :teacher, 1),
  (:pack_pair, :biz, :beto, 1, now() + interval '2 days', :teacher, 2);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by) values
  (:biz, :beto, :pack_soon, 2, 'pack_load', :teacher),
  (:biz, :beto, :pack_old, 3, 'pack_load', :teacher),
  (:biz, :beto, :pack_pair, 1, 'pack_load', :teacher);

select is(public.next_usable_pack(:biz, :beto), :pack_pair::uuid,
  'entre los vigentes elige el que vence primero');
select is(public.next_usable_pack(:biz, :beto, 2), :pack_pair::uuid,
  'para 2 personas sirve el pack de parejas');
select is(public.next_usable_pack(:biz, :beto, 3), null::uuid,
  'para 3 personas ningún pack alcanza');

-- el pack de parejas se agota: pasa al siguiente que vence
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :beto, :pack_pair, -1, 'booking', :teacher);
select is(public.next_usable_pack(:biz, :beto), :pack_soon::uuid, 'un pack sin saldo se saltea');
select is(public.next_usable_pack(:biz, :beto, 2), null::uuid,
  'y para 2 personas ya no queda ninguno');
select is(public.next_usable_pack(:biz, :ana), (select id from public.credit_pack where user_id = :ana limit 1),
  'cada alumno ve solo sus packs (Ana usa el suyo, no el de Beto)');
select is(public.next_usable_pack('00000000-0000-4000-8000-000000000999', :beto), null::uuid,
  'y cada comercio los suyos');

-- ===== la devolución vuelve al pack de origen
select pg_temp.login(:beto);
select public.book_session(:s_far);
reset role;
select is((select pack_id from public.credit_ledger where reason = 'booking' and booking_id = (
             select id from public.booking where user_id = :beto and session_id = :s_far)), :pack_soon::uuid,
  'la reserva gasta el pack vigente');

select pg_temp.login(:teacher);
select public.cancel_class_session(:s_far);
reset role;
select is((select pack_id from public.credit_ledger where reason = 'cancel_refund' and user_id = :beto), :pack_soon::uuid,
  'cancelar la clase devuelve el crédito al mismo pack');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where pack_id = :pack_soon), 2,
  'el pack queda con su saldo original');

-- reserva en un pack que vence después: si el pack se vence antes de cancelar, la devolución no lo revive
select pg_temp.login(:beto);
select public.book_session(:s_far2);
reset role;
update public.credit_pack set expires_at = now() - interval '1 minute' where id = :pack_soon;
select pg_temp.login(:teacher);
select public.cancel_class_session(:s_far2);
reset role;
select is((select count(*)::int from public.credit_ledger where reason = 'cancel_refund' and user_id = :beto
           and pack_id = :pack_soon), 2, 'la devolución queda anotada en el pack aunque ya venció');
select is(public.next_usable_pack(:biz, :beto), null::uuid,
  'pero un pack vencido no se puede volver a usar');
select is((select count(*)::int from public.credit_pack p where p.user_id = :beto), 3,
  'ni se crea un pack nuevo por la devolución');

-- ===== cancel_future_bookings (lo usan la baja y pausar el comercio): solo lo futuro y vivo
select is(has_function_privilege('authenticated', 'public.cancel_future_bookings(uuid, text, uuid)', 'execute'), false,
  'un alumno logueado no puede llamarlo para cancelar reservas ajenas');

insert into public.booking (id, business_id, session_id, user_id, status) values
  ('00000000-0000-4000-8000-0000000000e1', :biz, :s_live1, :ana, 'confirmed'),
  ('00000000-0000-4000-8000-0000000000e2', :biz, :s_live2, :ana, 'pending'),
  ('00000000-0000-4000-8000-0000000000e3', :biz, :s_past, :ana, 'attended'),
  ('00000000-0000-4000-8000-0000000000e4', :biz, :s_live1, :beto, 'confirmed');
insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
select :biz, :ana, p.id, '00000000-0000-4000-8000-0000000000e1', -1, 'booking', :teacher
from public.credit_pack p where p.user_id = :ana limit 1;
create temp table ana_before as
  select coalesce(sum(delta), 0)::int as n from public.credit_ledger where user_id = :ana;

select is(public.cancel_future_bookings(:ana, 'prueba'), 2,
  'cancela las futuras vivas de la persona (confirmada y pendiente)');
select is((select status::text from public.booking where id = '00000000-0000-4000-8000-0000000000e3'), 'attended',
  'la clase a la que ya fue no se toca');
select is((select status::text from public.booking where id = '00000000-0000-4000-8000-0000000000e4'), 'confirmed',
  'ni las reservas de otra persona');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :ana),
          (select n from ana_before) + 1,
  'devuelve solo el crédito que se había gastado (la pendiente no gastó)');
select is((select pack_id from public.credit_ledger where reason = 'cancel_refund' and user_id = :ana),
          (select pack_id from public.credit_ledger where booking_id = '00000000-0000-4000-8000-0000000000e1' and delta < 0),
  'al pack del que salió');
select is(public.cancel_future_bookings(:ana, 'otra vez'), 0, 'repetirlo no devuelve nada de nuevo');
select is(public.cancel_future_bookings(null, 'comercio cerrado', :biz), 1,
  'sin persona y con comercio: cancela las de todos los alumnos del comercio');

select * from finish();
rollback;
