-- Formato de reserva del comercio (horarios fijos u horas libres): lo mínimo para activar cada uno,
-- qué se ofrece después de cambiar, clases con anotados que siguen en pie y se llenan, clases
-- sin anotados que se liberan, vuelta a horarios fijos, choques con turnos de servicio, un solo
-- cierre de días y permisos. Seed: comercio 1, profe a1, Ana (b1) con créditos.
begin;
select plan(24);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_full '''00000000-0000-4000-8000-0000000000e1'''
\set s_empty '''00000000-0000-4000-8000-0000000000e2'''
\set svc '''00000000-0000-4000-8000-0000000005b1'''

-- Fechas locales de Buenos Aires, a 20 días: sin choques con las clases del seed (se las saca).
create temp table days as select ((now() at time zone 'America/Argentina/Buenos_Aires')::date + 20) as d;
grant select on days to authenticated;

delete from public.class_session where business_id = :biz;
delete from public.class_template where business_id = :biz;
delete from public.service where business_id = :biz;
update public.business set prep_minutes = 0 where id = :biz;
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
select v.id, :biz, :instr, v.title,
       ((d.d + v.plus + time '19:00') at time zone 'America/Argentina/Buenos_Aires'),
       ((d.d + v.plus + time '21:00') at time zone 'America/Argentina/Buenos_Aires'), 8
from days d, (values (:s_full::uuid, 'Con anotados', 0), (:s_empty::uuid, 'Sin anotados', 1)) v(id, title, plus);
select pg_temp.login(:ana);
select public.book_session(:s_full);
reset role;

-- ===== el comercio parte en horarios fijos
select is((select booking_mode from public.business where id = :biz), 'fixed', 'los comercios parten en horarios fijos');
select is(public.get_business_booking_mode_by_slug((select slug from public.business where id = :biz)), 'fixed',
  'el formato se lee por el slug sin sesión');

-- ===== no se activa sin lo mínimo
select pg_temp.login(:teacher);
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'free')$$,
  'P0001', 'needs_service', 'sin servicio activo no se pasa a horas libres');
reset role;
insert into public.service (id, business_id, name, duration_minutes, price_ars) values (:svc, :biz, 'Masaje', 60, 50000);
select pg_temp.login(:teacher);
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'free')$$,
  'P0001', 'needs_window', 'sin franja de disponibilidad tampoco');
select is((select missing from public.preview_booking_mode_change(:biz, 'free')), array['windows'],
  'la vista previa dice qué falta');
reset role;
select public.replace_weekday_windows(:biz, extract(dow from (select d from days))::int, array['16:00']::time[], array['23:00']::time[]);

-- ===== vista previa: qué sigue y qué deja de ofrecerse
select pg_temp.login(:teacher);
select is((select (kept_sessions, kept_bookings, closing_sessions)::text from public.preview_booking_mode_change(:biz, 'free')),
  '(1,1,1)', 'la vista previa cuenta la clase con anotados, su reserva y la clase vacía');

-- ===== el cambio
select is((select closed_sessions from public.set_booking_mode(:biz, 'free')), 1, 'se cierra la clase sin anotados');
select is((select booking_mode from public.business where id = :biz), 'free', 'el comercio queda en horas libres');
select is((select status::text from public.class_session where id = :s_full), 'scheduled', 'la clase con anotados sigue en pie');
select is((select status::text from public.class_session where id = :s_empty), 'cancelled', 'la clase vacía deja de ofrecerse');
select is((select count(*)::int from public.booking where session_id = :s_full and status = 'confirmed'), 1,
  'no se canceló ninguna reserva');
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'free')$$,
  'P0001', 'unchanged', 'cambiar al formato que ya tiene avisa');
reset role;
select is((select sum(delta)::int from public.credit_ledger where user_id = :ana), 3, 'los créditos no se tocan (solo el de la reserva)');

-- ===== la clase en pie sigue aceptando gente y ocupa su horario
select is(public.generate_class_sessions(:biz), 0, 'en horas libres no se generan clases nuevas');
select is((select string_agg(to_char(starts_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI'), ',' order by starts_at)
           from public.get_service_free_starts(:svc, (select d from days))), '16:00,17:00,18:00,21:00,22:00',
  'los horarios libres esquivan la clase de 19 a 21 que sigue en pie');

-- ===== si todos los anotados cancelan, la clase se libera
select pg_temp.login(:ana);
select public.cancel_booking((select id from public.booking where session_id = :s_full and user_id = :ana and status = 'confirmed'));
reset role;
select is((select status::text from public.class_session where id = :s_full), 'cancelled',
  'cuando cancela el último anotado, la clase deja de ofrecerse');

-- ===== volver a horarios fijos: se reabren las clases y se respetan los turnos de servicio
insert into public.service_appointment (business_id, service_id, user_id, starts_at, ends_at, blocked_until)
select :biz, :svc, :ana, (d.d + time '19:30') at time zone 'America/Argentina/Buenos_Aires',
       (d.d + time '20:30') at time zone 'America/Argentina/Buenos_Aires',
       (d.d + time '20:30') at time zone 'America/Argentina/Buenos_Aires' from days d;
insert into public.class_template (business_id, instructor_id, title, weekday, start_time, duration_minutes)
select :biz, :instr, 'Alfarería', extract(dow from d.d)::int, time '07:00', 60 from days d;
select pg_temp.login(:teacher);
select is((select (reopened_sessions, skipped_sessions)::text from public.set_booking_mode(:biz, 'fixed')), '(1,1)',
  'al volver reabre la clase que no pisa nada y no reabre la que pisa un turno');
select is((select status::text from public.class_session where id = :s_empty), 'scheduled', 'la clase libre vuelve');
select is((select status::text from public.class_session where id = :s_full), 'cancelled', 'la que pisa un turno de servicio no vuelve');
select is((select count(*)::int from public.get_service_free_starts(:svc, (select d from days))), 0,
  'en horarios fijos no hay horas libres');
reset role;

-- ===== un solo "Cerrar días"
update public.business set booking_mode = 'free' where id = :biz;
insert into public.closed_period (business_id, from_day, to_day) select :biz, d.d, d.d from days d;
select is((select count(*)::int from public.get_service_free_starts(:svc, (select d from days))), 0,
  'un día cerrado desde la Agenda tampoco tiene horas libres');

-- ===== permisos
select pg_temp.login(:ana);
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'fixed')$$,
  '42501', null, 'una alumna no cambia el formato');
select throws_ok($$update public.business set booking_mode = 'free' where id = '00000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'no se cambia con un update directo');
reset role;
select throws_ok($$select * from public.preview_booking_mode_change('00000000-0000-4000-8000-000000000001', 'free')$$,
  '42501', null, 'sin sesión no hay vista previa');

select * from finish();
rollback;
