-- Desactivar la cuenta (pausa reversible): cancela reservas futuras con reintegro, oculta al
-- alumno del profe, bloquea reservar y se revierte al reactivar. Un profe no puede desactivarse.
begin;
select plan(15);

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

insert into public.profile (user_id, full_name) values
  (:ana, 'Ana'), (:beto, 'Beto'), (:teacher, 'Profe');
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Futura', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Otra', now() + interval '4 days', now() + interval '4 days 1 hour', 5);

select pg_temp.login(:ana);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');
select * from public.book_session('00000000-0000-4000-8000-0000000000f2');
select pg_temp.login(:beto);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');

-- ===== el cliente no toca el estado a mano
select pg_temp.login(:ana);
select throws_ok($$update public.profile set deactivated_at = now() where user_id = '00000000-0000-4000-8000-0000000000b1'$$,
  '42501', 'deactivation_via_rpc_only', 'no se desactiva con un update directo');

-- ===== desactivar
select is((select upcoming_bookings from public.get_my_businesses()), 2, 'antes: dos reservas futuras');
select is((select credits from public.get_my_businesses()), 2, 'antes: 2 créditos (4 menos 2 reservas)');
select is(public.deactivate_my_account(), 2, 'desactivar cancela las dos reservas futuras');
select is((select upcoming_bookings from public.get_my_businesses()), 0, 'ya no tiene reservas futuras');
select is((select credits from public.get_my_businesses()), 4, 'los créditos vuelven completos');
select is(public.deactivate_my_account(), 0, 'desactivar de nuevo no hace nada');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'P0001', 'account_deactivated', 'una cuenta desactivada no reserva');

-- ===== el profe no la ve; a Beto sí
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_students_overview(:biz) where user_id = :ana), 0,
  'el profe no ve a la alumna desactivada');
select is((select count(*)::int from public.get_students_overview(:biz) where user_id = :beto), 1,
  'el resto de las alumnas sigue a la vista');

-- ===== reactivar
select pg_temp.login(:ana);
select lives_ok($$select public.reactivate_my_account()$$, 'reactivar');
select is((select credits from public.get_my_businesses()), 4, 'sigue en su comercio con sus créditos');
select is((select upcoming_bookings from public.get_my_businesses()), 0, 'las reservas canceladas no vuelven');
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_students_overview(:biz) where user_id = :ana), 1,
  'el profe la vuelve a ver');

-- ===== un profe no puede desactivarse
select throws_ok($$select public.deactivate_my_account()$$, 'P0001', 'teacher_has_business',
  'un profe con comercio no puede desactivarse');

select * from finish();
rollback;
