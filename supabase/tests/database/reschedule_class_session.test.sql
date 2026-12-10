-- Mover una clase puntual: permisos, validaciones, cupo vs. reservas, marca de modificada,
-- que la regeneración no la pise y cancelación sin penalidad para quien ya había reservado.
begin;
select plan(17);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_near '''00000000-0000-4000-8000-0000000000c1'''
\set s_far '''00000000-0000-4000-8000-0000000000c2'''
\set s_past '''00000000-0000-4000-8000-0000000000c3'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_near, :biz, :instr, 'Cerca', now() + interval '5 hours', now() + interval '6 hours', 5),
  (:s_far, :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  (:s_past, :biz, :instr, 'Pasada', now() - interval '2 hours', now() - interval '1 hour', 5);

-- Ana reserva la clase cercana (dentro de la ventana de 24 h: no podría cancelar sola).
select pg_temp.login(:ana);
select * from public.book_session(:s_near);
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c1', now() + interval '2 days', 60, 5)$$,
  '42501', null, 'una alumna no mueve clases');
reset role;

-- ===== validaciones
select pg_temp.login(:teacher);
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c3', now() + interval '2 days', 60, 5)$$,
  'P0001', 'session_started', 'no se mueve una clase que ya empezó');
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c2', now() - interval '1 hour', 60, 5)$$,
  'P0001', 'start_in_past', 'no se mueve al pasado');
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c2', now() + interval '2 days', 0, 5)$$,
  'P0001', 'invalid_duration', 'duración inválida');
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c1', now() + interval '2 days', 60, 0)$$,
  'P0001', 'invalid_capacity', 'cupo inválido');
reset role;

-- el cupo no baja de las reservas vivas
insert into public.booking (business_id, session_id, user_id, status) values
  (:biz, :s_far, '00000000-0000-4000-8000-0000000000b2', 'confirmed'),
  (:biz, :s_near, '00000000-0000-4000-8000-0000000000b2', 'confirmed');
select pg_temp.login(:teacher);
select lives_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c2', now() + interval '4 days', 45, 1)$$,
  'cupo igual a las reservas vivas está permitido');
select throws_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c1', now() + interval '2 days', 60, 1)$$,
  'P0001', 'capacity_below_booked', 'cupo menor a las reservas: se rechaza y no se echa a nadie');
reset role;

-- ===== el cambio
select pg_temp.login(:teacher);
select lives_ok($$select public.reschedule_class_session('00000000-0000-4000-8000-0000000000c1', now() + interval '6 hours', 90, 8)$$,
  'el profe mueve la clase');
reset role;
select is((select ends_at - starts_at from public.class_session where id = :s_near), interval '90 minutes',
  'cambia la duración');
select is((select capacity from public.class_session where id = :s_near), 8, 'cambia el cupo');
select ok((select original_starts_at is not null and rescheduled_at is not null from public.class_session where id = :s_near),
  'queda marcada como modificada con su fecha original');
select is((select count(*)::int from public.booking where session_id = :s_near and status = 'confirmed'), 2,
  'las reservas se mantienen en la clase movida');
select is((select count(*)::int from public.class_session_change where session_id = :s_near), 1,
  'queda el evento del cambio para avisar a los alumnos');

-- ===== regeneración: no la pisa ni recrea el horario original
insert into public.class_template (id, business_id, instructor_id, title, weekday, start_time, duration_minutes)
select '00000000-0000-4000-8000-0000000000c9', :biz, :instr, 'Semanal',
       extract(dow from (now() at time zone 'America/Argentina/Buenos_Aires') + interval '2 days')::int, '10:00', 60;
create temp table moved as
  select id, starts_at from public.class_session
  where template_id = '00000000-0000-4000-8000-0000000000c9' order by starts_at limit 1;
grant select on moved to authenticated;
select pg_temp.login(:teacher);
select public.reschedule_class_session((select id from moved), (select starts_at + interval '30 minutes' from moved), 60, 5);
reset role;
update public.class_template set capacity = 7 where id = '00000000-0000-4000-8000-0000000000c9';
select is((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-0000000000c9'
           and starts_at = (select starts_at from moved)), 0,
  'resincronizar el horario no recrea la clase en su hora original');
select is((select capacity from public.class_session where id = (select id from moved)), 5,
  'resincronizar tampoco pisa la clase movida');

-- ===== el alumno cancela sin perder
-- now() es fijo dentro de la transacción del test: se simula que Ana reservó antes del cambio.
update public.booking set created_at = now() - interval '1 hour'
where session_id = :s_near and user_id = :ana;
select pg_temp.login(:ana);
select lives_ok($$select public.cancel_booking((select id from public.booking
  where user_id = '00000000-0000-4000-8000-0000000000b1' and session_id = '00000000-0000-4000-8000-0000000000c1'))$$,
  'cancela dentro de la ventana porque el cambio no fue suyo');
reset role;
select is((select sum(delta)::int from public.credit_ledger l join public.booking bk on bk.id = l.booking_id
           where bk.session_id = :s_near), 0, 'el crédito vuelve');

select * from finish();
rollback;
