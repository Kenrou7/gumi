-- Sumar créditos a mano confirma solas las reservas pendientes del alumno: las más próximas
-- primero, solo mientras alcancen los créditos, sin tocar clases empezadas, canceladas ni
-- solicitudes con pago por transferencia. Usa el seed (profe a1; Beto sin créditos; Ana con pack).
begin;
select plan(13);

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
\set s_near '''00000000-0000-4000-8000-0000000000f1'''
\set s_mid '''00000000-0000-4000-8000-0000000000f2'''
\set s_far '''00000000-0000-4000-8000-0000000000f3'''
\set s_paid '''00000000-0000-4000-8000-0000000000f4'''
\set s_started '''00000000-0000-4000-8000-0000000000f5'''
\set s_cancelled '''00000000-0000-4000-8000-0000000000f6'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity, status) values
  (:s_near, :biz, :instr, 'Cercana', now() + interval '2 days', now() + interval '2 days 1 hour', 5, 'scheduled'),
  (:s_mid, :biz, :instr, 'Media', now() + interval '3 days', now() + interval '3 days 1 hour', 5, 'scheduled'),
  (:s_far, :biz, :instr, 'Lejana', now() + interval '4 days', now() + interval '4 days 1 hour', 5, 'scheduled'),
  (:s_paid, :biz, :instr, 'Con pago', now() + interval '2 days 12 hours', now() + interval '2 days 13 hours', 5, 'scheduled'),
  (:s_started, :biz, :instr, 'Empezada', now() - interval '10 minutes', now() + interval '50 minutes', 5, 'scheduled'),
  (:s_cancelled, :biz, :instr, 'Cancelada', now() + interval '1 day', now() + interval '1 day 1 hour', 5, 'cancelled');

insert into public.payment_request (id, business_id, user_id, total_ars, lines)
values ('00000000-0000-4000-8000-0000000000d1', :biz, :beto, 30000, '[]'::jsonb);

-- Insertadas de la más lejana a la más próxima: el orden tiene que salir de la fecha de la clase.
insert into public.booking (id, business_id, session_id, user_id, status, payment_request_id) values
  ('00000000-0000-4000-8000-0000000000e1', :biz, :s_far, :beto, 'pending', null),
  ('00000000-0000-4000-8000-0000000000e2', :biz, :s_mid, :beto, 'pending', null),
  ('00000000-0000-4000-8000-0000000000e3', :biz, :s_near, :beto, 'pending', null),
  ('00000000-0000-4000-8000-0000000000e4', :biz, :s_paid, :beto, 'pending', '00000000-0000-4000-8000-0000000000d1'),
  ('00000000-0000-4000-8000-0000000000e5', :biz, :s_started, :beto, 'pending', null),
  ('00000000-0000-4000-8000-0000000000e6', :biz, :s_cancelled, :beto, 'pending', null);

select pg_temp.login(:teacher);

-- ===== alcanza para algunas: confirma las más próximas
create temp table r1 as
  select public.adjust_credits(:biz, :beto, 2, null) as res;
select is((select jsonb_array_length(res -> 'confirmed') from r1), 2, 'con 2 créditos se confirman 2 reservas');
select is((select res -> 'confirmed' -> 0 ->> 'title' from r1), 'Cercana', 'la primera confirmada es la más próxima');
select is((select res -> 'confirmed' -> 1 ->> 'title' from r1), 'Media', 'la segunda es la siguiente');
select is((select status from public.booking where id = '00000000-0000-4000-8000-0000000000e1'),
  'pending'::public.booking_status, 'la más lejana sigue pendiente: no alcanzaron los créditos');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 0,
  'el saldo queda en 0: 2 sumados - 2 de las reservas');
select is((select count(*)::int from public.credit_ledger where user_id = :beto and reason = 'booking' and booking_id is not null), 2,
  'cada descuento queda ligado a su reserva');

-- ===== alcanza para todas las elegibles; las empezadas, canceladas y con pago no se tocan
create temp table r2 as
  select public.adjust_credits(:biz, :beto, 5, 'Regalo') as res;
select is((select jsonb_array_length(res -> 'confirmed') from r2), 1, 'solo queda 1 elegible: la lejana');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :beto), 4,
  'el saldo es 5 sumados - 1 de la reserva');
select is((select count(*)::int from public.booking
           where user_id = :beto and status = 'pending'
             and id in ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000e6')),
  3, 'la de pago por transferencia, la empezada y la cancelada siguen pendientes');

-- ===== ninguna pendiente, y restar no confirma nada
select is((select public.adjust_credits(:biz, :ana, 1, null) -> 'confirmed'), '[]'::jsonb,
  'sin pendientes no se confirma nada');
select is((select public.adjust_credits(:biz, :beto, -1, 'Ajuste') -> 'confirmed'), '[]'::jsonb,
  'restar créditos no confirma nada');

-- ===== un alumno no puede usarlo
select pg_temp.login(:ana);
select throws_ok(format($$select public.adjust_credits(%L, %L, 1, null)$$, :biz, :ana),
  '42501', 'forbidden', 'un alumno no puede sumarse créditos');
reset role;
select is((select status from public.booking where id = '00000000-0000-4000-8000-0000000000e4'),
  'pending'::public.booking_status, 'la solicitud con pago sigue su propio flujo');

select * from finish();
rollback;
