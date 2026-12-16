-- Deshacer una reserva: dentro de la gracia se cancela gratis aunque el comercio no permita
-- cancelar o la clase empiece enseguida; pasada la gracia rige la regla de siempre.
begin;
select plan(9);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_soon '''00000000-0000-4000-8000-0000000000f1'''
\set s_late '''00000000-0000-4000-8000-0000000000f2'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_soon, :biz, :instr, 'En una hora', now() + interval '1 hour', now() + interval '2 hours', 5),
  (:s_late, :biz, :instr, 'En dos horas', now() + interval '2 hours', now() + interval '3 hours', 5);
update public.business set cancellation_enabled = false where id = :biz;

select pg_temp.login(:ana);
select * from public.book_session(:s_soon);
select * from public.book_session(:s_late);

select ok((select undo_deadline from public.get_my_bookings('estudio-gumi') where session_id = :s_soon)
          > now() + interval '14 minutes', 'mis turnos informa hasta cuándo se puede deshacer');

-- ===== dentro de la gracia, sin cancelación en el comercio y con la clase por empezar
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f1'))$$,
  'deshacer a los pocos minutos funciona aunque el comercio no permita cancelar');
select is((select sum(delta)::int from public.credit_ledger l join public.booking bk on bk.id = l.booking_id
           where bk.session_id = :s_soon), 0, 'el crédito vuelve');
select is((select count(*)::int from public.booking where session_id = :s_soon and status <> 'cancelled'), 0,
  'el lugar queda libre');

-- ===== pasada la gracia
reset role;
update public.booking set created_at = now() - interval '20 minutes' where session_id = :s_late;
select pg_temp.login(:ana);
select ok((select undo_deadline from public.get_my_bookings('estudio-gumi') where session_id = :s_late) < now(),
  'a los 20 minutos la gracia ya venció');
select throws_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f2'))$$,
  'P0001', 'cancellation_disabled', 'a los 20 minutos vuelve a regir la regla del comercio');

-- ===== los minutos viven en la base
reset role;
update public.app_setting set int_value = 30 where key = 'booking_undo_minutes';
select pg_temp.login(:ana);
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000f2'))$$,
  'con 30 minutos de gracia, a los 20 todavía se puede deshacer');

-- ===== clase empezada y reserva ajena
reset role;
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values ('00000000-0000-4000-8000-0000000000f3', :biz, :instr, 'Empezada', now() - interval '10 minutes', now() + interval '50 minutes', 5);
insert into public.booking (business_id, session_id, user_id, status)
values (:biz, '00000000-0000-4000-8000-0000000000f3', :ana, 'confirmed');
select pg_temp.login(:ana);
select throws_ok($$select public.cancel_booking((select id from public.booking
  where session_id = '00000000-0000-4000-8000-0000000000f3'))$$, 'P0001', 'session_past',
  'no se deshace una clase que ya empezó');
select pg_temp.login(:beto);
select throws_ok($$select public.cancel_booking((select id from public.booking
  where session_id = '00000000-0000-4000-8000-0000000000f3' limit 1))$$, 'P0002', 'booking_not_found',
  'no se deshace la reserva de otra persona');

select * from finish();
rollback;
