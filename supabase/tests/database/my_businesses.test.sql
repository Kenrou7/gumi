-- Perfil del alumno: mis comercios con créditos, historial de créditos y "Dejar este comercio".
begin;
select plan(19);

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
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Futura', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Cerca', now() + interval '2 hours', now() + interval '3 hours', 5);

-- Ana reserva dos clases; Beto una.
select pg_temp.login(:ana);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');
select * from public.book_session('00000000-0000-4000-8000-0000000000f2');
select pg_temp.login(:beto);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');

-- ===== mis comercios
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_businesses()), 1, 've un comercio');
select is((select credits from public.get_my_businesses()), 2, 'créditos vigentes: 4 menos 2 reservas');
select is((select upcoming_bookings from public.get_my_businesses()), 2, 'cuenta sus reservas futuras');

select ok((select next_expiry from public.get_my_businesses()) > now(), 'Ana ve cuándo vence su pack');
select ok((select address from public.get_my_businesses()) is not distinct from (select address from public.business where id = :biz), 'trae la dirección del comercio');

select pg_temp.login(:beto);
select is((select next_expiry from public.get_my_businesses()), null, 'sin pack no hay vencimiento');
select is((select credits from public.get_my_businesses()), 0, 'sin pack, 0 créditos');
select is((select upcoming_bookings from public.get_my_businesses()), 1,
  'sin créditos su reserva queda pendiente y cuenta igual');

-- ===== historial
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_credit_history('estudio-gumi')), 3,
  'historial: carga de pack y dos reservas');
select is((select reason from public.get_my_credit_history('estudio-gumi') where delta = 4), 'pack_load'::public.ledger_reason,
  'incluye la carga del pack');
select ok(exists (select 1 from public.get_my_credit_history('estudio-gumi') where session_title = 'Futura' and delta = -1),
  'la reserva trae el título de la clase');
select is((select count(*)::int from public.get_my_credit_history('estudio-gumi', 1)), 1, 'respeta el límite');
select is((select count(*)::int from public.get_my_credit_history('no-existe')), 0, 'comercio inexistente: vacío');
select pg_temp.login(:beto);
select is((select count(*)::int from public.get_my_credit_history('estudio-gumi')), 0,
  'no ve movimientos de otra persona');

-- ===== dejar el comercio
select throws_ok($$select public.leave_business('no-existe')$$, 'P0002', 'not_a_member',
  'no se puede dejar un comercio donde no se es alumno');
select pg_temp.login(:ana);
select lives_ok($$select public.leave_business('estudio-gumi')$$, 'Ana deja el comercio');
select is((select count(*)::int from public.get_my_businesses()), 0, 'ya no figura en sus comercios');
reset role;
select is((select count(*)::int from public.booking where user_id = :ana)
          + (select count(*)::int from public.credit_ledger where user_id = :ana), 0,
  'se van sus reservas y movimientos de ese comercio');
select is((select count(*)::int from public.membership where business_id = :biz and user_id = :beto), 1,
  'las demás alumnas no se tocan');

select * from finish();
rollback;
