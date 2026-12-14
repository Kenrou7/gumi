-- Horarios y cupos: generación idempotente de sesiones, resincronización de la grilla y
-- cancelación de una sesión con devolución de créditos. Usa el seed (comercio 1).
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

-- ===== 1. generación
-- Son 4 semanas, o 3 si hoy es el día del horario y su hora ya pasó (la de hoy no cuenta como futura).
select ok((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-000000000021'
           and starts_at > now() and starts_at <= now() + interval '29 days') in (3, 4),
  'el trigger del seed generó 4 semanas del horario semanal (3 si la clase de hoy ya pasó)');
select is((select count(*)::int from public.class_session
           where template_id = '00000000-0000-4000-8000-000000000021'
             and ((starts_at at time zone 'America/Argentina/Buenos_Aires')::time <> '18:00'
                  or extract(dow from starts_at at time zone 'America/Argentina/Buenos_Aires') <> 1)), 0,
  'las sesiones caen el día y la hora local de Buenos Aires');
select is((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-000000000021'
           and ends_at - starts_at <> interval '60 minutes'), 0, 'la duración se respeta');
select is(public.generate_class_sessions(:biz::uuid), 0, 'generar de nuevo no duplica nada');

-- cupo por defecto del comercio cuando el horario no tiene cupo propio
insert into public.class_template (id, business_id, instructor_id, title, weekday, start_time, duration_minutes)
select '00000000-0000-4000-8000-0000000000e1', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Stretching',
       extract(dow from (now() at time zone 'America/Argentina/Buenos_Aires') + interval '2 days')::int, '10:00', 45;
select is((select min(capacity) from public.class_session where template_id = '00000000-0000-4000-8000-0000000000e1'),
          10, 'sin cupo propio usa el cupo por defecto del comercio');
update public.class_template set capacity = 3 where id = '00000000-0000-4000-8000-0000000000e1';
select is((select min(capacity) from public.class_session where template_id = '00000000-0000-4000-8000-0000000000e1'),
          3, 'el cupo del horario pisa el del comercio y se regeneran las sesiones futuras');

-- inactivo: no genera, y limpia las futuras sin reservas
update public.class_template set active = false where id = '00000000-0000-4000-8000-0000000000e1';
select is((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-0000000000e1'), 0,
  'desactivar el horario quita sus sesiones futuras sin reservas');

-- cambio de hora con una sesión reservada: la reservada se conserva
update public.class_template set active = true where id = '00000000-0000-4000-8000-0000000000e1';
insert into public.booking (business_id, session_id, user_id, status)
select :biz::uuid, id, :ana::uuid, 'confirmed' from public.class_session
where template_id = '00000000-0000-4000-8000-0000000000e1' order by starts_at limit 1;
update public.class_template set start_time = '11:00' where id = '00000000-0000-4000-8000-0000000000e1';
select is((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-0000000000e1'
           and (starts_at at time zone 'America/Argentina/Buenos_Aires')::time = '10:00'), 1,
  'la sesión con reservas conserva su hora vieja');
select is((select count(*)::int from public.class_session where template_id = '00000000-0000-4000-8000-0000000000e1'
           and (starts_at at time zone 'America/Argentina/Buenos_Aires')::time = '11:00'), 4,
  'las demás pasan a la hora nueva');

-- ===== 2. permisos
select pg_temp.login(:ana::uuid);
select lives_ok($$select public.ensure_class_sessions('00000000-0000-4000-8000-000000000001')$$,
  'una alumna del comercio puede extender el horizonte');
select throws_ok($$select public.generate_class_sessions('00000000-0000-4000-8000-000000000001')$$, '42501', null,
  'la generación interna no se llama desde el cliente');
select throws_ok($$select public.cancel_class_session((select id from public.class_session limit 1))$$, '42501', null,
  'una alumna no cancela sesiones');
select throws_ok($$update public.class_session set status = 'cancelled'$$, '42501', null,
  'no se cancela con un update directo (se saltearía la devolución)');
reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select throws_ok($$select public.ensure_class_sessions('00000000-0000-4000-8000-000000000001')$$, '42501', null,
  'alguien ajeno al comercio no genera sesiones');
reset role;

-- ===== 3. cancelar una sesión
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values ('00000000-0000-4000-8000-0000000000e5', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Feriado',
        now() + interval '3 days', now() + interval '3 days 1 hour', 5);
insert into public.booking (id, business_id, session_id, user_id, status) values
  ('00000000-0000-4000-8000-0000000000e6', :biz::uuid, '00000000-0000-4000-8000-0000000000e5', :ana::uuid, 'confirmed'),
  ('00000000-0000-4000-8000-0000000000e7', :biz::uuid, '00000000-0000-4000-8000-0000000000e5', :beto::uuid, 'pending');
insert into public.credit_ledger (business_id, user_id, booking_id, delta, reason, created_by)
values (:biz::uuid, :ana::uuid, '00000000-0000-4000-8000-0000000000e6', -1, 'booking', :teacher::uuid);

create temp table before_balance as
  select coalesce(sum(delta), 0)::int as n from public.credit_ledger where user_id = :ana::uuid;
grant select on before_balance to authenticated;

select pg_temp.login(:teacher::uuid);
select is(public.cancel_class_session('00000000-0000-4000-8000-0000000000e5'), 2, 'cancela las 2 reservas vivas');
select is((select status::text from public.class_session where id = '00000000-0000-4000-8000-0000000000e5'), 'cancelled',
  'la sesión queda cancelada');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :ana::uuid),
          (select n from before_balance) + 1, 'Ana recupera su crédito');
select is((select count(*)::int from public.credit_ledger where user_id = :beto::uuid
           and booking_id = '00000000-0000-4000-8000-0000000000e7'), 0,
  'quien tenía una reserva pendiente (sin crédito gastado) no recibe nada');
select throws_ok($$select public.cancel_class_session('00000000-0000-4000-8000-0000000000e5')$$, 'P0001', null,
  'no se cancela dos veces (no devuelve el crédito dos veces)');

select * from finish();
rollback;
