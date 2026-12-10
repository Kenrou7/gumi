-- Vista del alumno: saldo de créditos vigentes y estado de mi reserva en el horario público.
begin;
select plan(7);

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
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Una', now() + interval '3 days', now() + interval '3 days 1 hour', 5);
-- Pack vencido con saldo: no cuenta.
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
values ('00000000-0000-4000-8000-0000000000d2', :biz, :ana, 3, now() - interval '1 day', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :ana, '00000000-0000-4000-8000-0000000000d2', 3, 'pack_load', :teacher);

select pg_temp.login(:ana);
select is(public.get_my_credits('estudio-gumi'), 4, 'saldo = packs vigentes (el vencido no cuenta)');
select is((select my_booking_status from public.get_public_schedule('estudio-gumi')
           where session_id = '00000000-0000-4000-8000-0000000000f1'), null,
  'sin reserva no hay estado');
select public.book_session('00000000-0000-4000-8000-0000000000f1');
select is(public.get_my_credits('estudio-gumi'), 3, 'reservar baja el saldo en 1');
select is((select my_booking_status from public.get_public_schedule('estudio-gumi')
           where session_id = '00000000-0000-4000-8000-0000000000f1'), 'confirmed'::public.booking_status,
  'con créditos la reserva se ve confirmada');

select pg_temp.login(:beto);
select is(public.get_my_credits('estudio-gumi'), 0, 'sin packs el saldo es 0');
select public.book_session('00000000-0000-4000-8000-0000000000f1');
select is((select my_booking_status from public.get_public_schedule('estudio-gumi')
           where session_id = '00000000-0000-4000-8000-0000000000f1'), 'pending'::public.booking_status,
  'sin créditos la reserva se ve pendiente');

reset role;
set local role anon;
select throws_ok($$select public.get_my_credits('estudio-gumi')$$, '42501', null, 'anon no puede pedir saldo');

select * from finish();
rollback;
