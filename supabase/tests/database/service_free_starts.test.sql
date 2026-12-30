-- Horarios libres de un servicio: encadenados desde la apertura y desde cada reserva (sin grilla),
-- preparación después del turno, bordes de franja, choques, preparación 0 y permisos.
-- Fechas de 2027 (futuras). Viernes = 5, lunes = 1. Hora local de Buenos Aires (UTC-3).
begin;
select plan(23);

\set biz '''00000000-0000-4000-8000-000000000001'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set s60 '''00000000-0000-4000-8000-0000000005a1'''
\set s90 '''00000000-0000-4000-8000-0000000005a2'''

insert into public.service (id, business_id, name, duration_minutes, price_ars) values
  (:s60, :biz, 'Descontracturante', 60, 65000),
  (:s90, :biz, 'Maderoterapia', 90, 55000);
update public.business set prep_minutes = 20, booking_mode = 'free' where id = :biz;

-- Inicios libres de un servicio un día, en hora local, como "09:00,10:20".
create function pg_temp.starts(p_service uuid, p_day date) returns text language sql as $$
  select coalesce(string_agg(to_char(starts_at at time zone 'America/Argentina/Buenos_Aires', 'HH24:MI'), ',' order by starts_at), '')
  from public.get_service_free_starts(p_service, p_day) $$;

-- Una reserva confirmada de Ana de 'from' a 'to' (hora local) con 'prep' minutos de preparación.
create function pg_temp.book(p_day date, p_from time, p_to time, p_prep int, p_status text default 'confirmed') returns void language sql as $$
  insert into public.service_appointment (business_id, service_id, user_id, starts_at, ends_at, blocked_until, status)
  select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000000b1',
         (p_day + p_from) at time zone 'America/Argentina/Buenos_Aires',
         (p_day + p_to) at time zone 'America/Argentina/Buenos_Aires',
         (p_day + p_to) at time zone 'America/Argentina/Buenos_Aires' + make_interval(mins => p_prep), p_status $$;

-- Viernes 8–13 y 16–17; lunes 8–9 (para el borde); martes sin franjas.
select public.replace_weekday_windows(:biz, 5, array['08:00', '16:00']::time[], array['13:00', '17:00']::time[]);
select public.replace_weekday_windows(:biz, 1, array['08:00']::time[], array['09:00']::time[]);

-- ===== encadenado desde la apertura (60 + 20)
select is(pg_temp.starts(:s60, '2027-03-05'), '08:00,09:20,10:40,12:00,16:00',
  'sin reservas: 8:00, 9:20, 10:40, 12:00 (termina 13:00, entra justo) y la segunda franja');
select is(pg_temp.starts(:s90, '2027-03-05'), '08:00,09:50',
  'con 90 min: 8:00 y 9:50; 11:40 terminaría 13:10 y 16:00 no entra en una franja de 1 h');

-- ===== bordes de franja
select is(pg_temp.starts(:s60, '2027-03-01'), '08:00', 'franja 8–9 y 1 h: entra 8:00 y la preparación se pasa del final');
select is(pg_temp.starts(:s90, '2027-03-01'), '', 'un servicio más largo que la franja no tiene horarios');
select is(pg_temp.starts(:s60, '2027-03-02'), '', 'un día sin franjas no tiene horarios');

-- ===== choques con reservas (incluida su preparación)
select pg_temp.book('2027-03-05', '09:20', '10:20', 20);  -- bloquea 9:20–10:40
select is(pg_temp.starts(:s60, '2027-03-05'), '08:00,10:40,12:00,16:00',
  'tras una reserva, el próximo inicio es su fin más la preparación (10:40)');
select pg_temp.book('2027-03-05', '12:00', '13:00', 20);   -- bloquea 12:00–13:20
select is(pg_temp.starts(:s60, '2027-03-05'), '08:00,10:40,16:00',
  'una reserva al final de la franja saca el último horario');

-- Una reserva cancelada no bloquea.
select pg_temp.book('2027-03-05', '16:00', '17:00', 20, 'cancelled');
select ok(pg_temp.starts(:s60, '2027-03-05') like '%16:00', 'una reserva cancelada no bloquea');

select pg_temp.book('2027-03-12', '09:10', '10:00', 20);   -- bloquea 9:10–10:20
select is(pg_temp.starts(:s60, '2027-03-12'), '10:20,11:40,16:00',
  'si la preparación pisaría la reserva (8:00 + 80 > 9:10), no se ofrece 8:00 y se salta a su fin más preparación');

-- Reserva que arranca en la franja anterior y su preparación llega a la siguiente.
select pg_temp.book('2027-03-19', '15:30', '16:30', 20);   -- bloquea 15:30–16:50
select is(pg_temp.starts(:s60, '2027-03-19'), '08:00,09:20,10:40,12:00',
  'sin lugar en la segunda franja: 16:50 + 60 pasa de las 17:00');
select pg_temp.book('2027-03-26', '07:30', '08:30', 20);   -- bloquea 7:30–8:50, antes de abrir
select is(pg_temp.starts(:s60, '2027-03-26'), '08:50,10:10,11:30,16:00',
  'una reserva que se mete en la apertura desplaza la cadena a su fin más preparación');

-- Una reserva de otro servicio del mismo comercio también bloquea (misma agenda).
select pg_temp.book('2027-04-02', '08:00', '09:00', 20);
select is(pg_temp.starts(:s90, '2027-04-02'), '09:20,11:10', 'el otro servicio ve el mismo bloqueo');

-- ===== preparación 0
update public.business set prep_minutes = 0 where id = :biz;
select is(pg_temp.starts(:s60, '2027-04-09'), '08:00,09:00,10:00,11:00,12:00,16:00', 'preparación 0: turnos pegados');
select is(pg_temp.starts(:s60, '2027-03-01'), '08:00', 'preparación 0, franja 8–9: un solo turno');
update public.business set prep_minutes = 20 where id = :biz;

-- ===== excepciones por fecha
insert into public.availability_exception (business_id, day, kind) values (:biz, '2027-04-16', 'closed');
select is(pg_temp.starts(:s60, '2027-04-16'), '', 'un día cerrado no tiene horarios');
insert into public.availability_exception (business_id, day, kind, start_time, end_time) values (:biz, '2027-04-20', 'extra', '10:00', '11:00');
select is(pg_temp.starts(:s60, '2027-04-20'), '10:00', 'una franja extra suma horarios un día sin franjas');

-- ===== servicio inactivo, comercio pausado, pasado, servicio inexistente
update public.service set active = false where id = :s90;
select is(pg_temp.starts(:s90, '2027-03-05'), '', 'un servicio inactivo no tiene horarios');
update public.business set paused_at = now() where id = :biz;
select is(pg_temp.starts(:s60, '2027-03-05'), '', 'un comercio pausado no tiene horarios');
update public.business set paused_at = null where id = :biz;
select is(pg_temp.starts(:s60, '2020-01-03'), '', 'un día pasado no tiene horarios');
select is(pg_temp.starts(gen_random_uuid(), '2027-03-05'), '', 'un servicio inexistente no tiene horarios');

-- ===== permisos: sin sesión y con sesión de alumna la llaman; la tabla de reservas no se lee
set local role anon;
select is(pg_temp.starts(:s60, '2027-03-12'), '10:20,11:40,16:00', 'sin sesión se pueden ver los horarios libres');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', :ana::uuid, 'role', 'authenticated')::text, true);
set local role authenticated;
select is((select count(*)::int from public.service_appointment where user_id <> :ana::uuid), 0,
  'una alumna no ve reservas ajenas');
select throws_ok($$insert into public.service_appointment (business_id, service_id, user_id, starts_at, ends_at, blocked_until)
  values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000000b1',
          now() + interval '9 days', now() + interval '9 days 1 hour', now() + interval '9 days 1 hour')$$,
  '42501', null, 'la API todavía no escribe reservas');

select * from finish();
rollback;
