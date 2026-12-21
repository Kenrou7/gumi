-- Borrar una clase puntual: solo staff, solo futuras, solo sin reservas vivas; una semana de
-- un horario no vuelve a generarse y las otras semanas no cambian. Usa el seed (comercio 1).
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
\set slot '''00000000-0000-4000-8000-000000000021'''

-- Sueltas: libre, con reserva viva, con reserva cancelada, cancelada con reservas y una que ya empezó.
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity, status) values
  ('00000000-0000-4000-8000-0000000000f1', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Libre',
   now() + interval '2 days', now() + interval '2 days 1 hour', 5, 'scheduled'),
  ('00000000-0000-4000-8000-0000000000f2', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Reservada',
   now() + interval '2 days', now() + interval '2 days 1 hour', 5, 'scheduled'),
  ('00000000-0000-4000-8000-0000000000f3', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Desreservada',
   now() + interval '2 days', now() + interval '2 days 1 hour', 5, 'scheduled'),
  ('00000000-0000-4000-8000-0000000000f4', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Cancelada',
   now() + interval '2 days', now() + interval '2 days 1 hour', 5, 'cancelled'),
  ('00000000-0000-4000-8000-0000000000f5', :biz::uuid, '00000000-0000-4000-8000-000000000011', 'Empezada',
   now() - interval '10 minutes', now() + interval '50 minutes', 5, 'scheduled');
insert into public.booking (business_id, session_id, user_id, status) values
  (:biz::uuid, '00000000-0000-4000-8000-0000000000f2', :ana::uuid, 'pending'),
  (:biz::uuid, '00000000-0000-4000-8000-0000000000f3', :ana::uuid, 'cancelled'),
  (:biz::uuid, '00000000-0000-4000-8000-0000000000f4', :ana::uuid, 'cancelled');

create temp table week as
  select id, starts_at from public.class_session
  where template_id = :slot::uuid and starts_at > now() order by starts_at limit 2;
grant select on week to authenticated;

-- ===== 1. permisos
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f1')$$, '42501', null,
  'sin sesión no se borra');
select pg_temp.login(:ana::uuid);
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f1')$$, '42501', null,
  'una alumna no borra clases');
select throws_ok($$delete from public.class_session where id = '00000000-0000-4000-8000-0000000000f1'$$, '42501', null,
  'no se borra con un delete directo');
select throws_ok($$insert into public.class_session_skip (business_id, template_id, day, created_by)
  values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000021', current_date,
          '00000000-0000-4000-8000-0000000000b1')$$, '42501', null,
  'los días salteados no se escriben desde el cliente');
reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f1')$$, '42501', null,
  'alguien ajeno al comercio no borra clases');
reset role;

-- ===== 2. reglas
select pg_temp.login(:teacher::uuid);
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f2')$$, 'P0001',
  'session_has_bookings', 'con una reserva viva no se borra (se cancela)');
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f4')$$, 'P0001',
  'session_has_bookings', 'una clase cancelada con reservas queda (sus avisos a los alumnos no se pierden)');
select throws_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f5')$$, 'P0001',
  'session_started', 'una clase que ya empezó no se borra');
select lives_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f1')$$,
  'el profe borra una clase suelta sin reservas');
select lives_ok($$select public.delete_class_session('00000000-0000-4000-8000-0000000000f3')$$,
  'una clase con solo reservas canceladas se borra');
reset role;
select is((select count(*)::int from public.class_session
           where id in ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000f3')), 0,
  'las sueltas borradas ya no están');
select is((select count(*)::int from public.class_session where id = '00000000-0000-4000-8000-0000000000f2'), 1,
  'la reservada sigue');

-- ===== 3. una semana de un horario
select pg_temp.login(:teacher::uuid);
select lives_ok($$select public.delete_class_session((select id from week order by starts_at limit 1))$$,
  'el profe borra una sola semana del horario');
reset role;
select is((select count(*)::int from public.class_session where id = (select id from week order by starts_at limit 1)),
  0, 'esa semana ya no está');
select is((select count(*)::int from public.class_session
           where id = (select id from week order by starts_at offset 1 limit 1)), 1,
  'la semana siguiente sigue igual');
select pg_temp.login(:ana::uuid);
select public.ensure_class_sessions(:biz::uuid);
reset role;
select is((select count(*)::int from public.class_session
           where template_id = :slot::uuid and starts_at = (select starts_at from week order by starts_at limit 1)), 0,
  'regenerar no la vuelve a crear');
update public.class_template set start_time = '19:00' where id = :slot::uuid;
select is((select count(*)::int from public.class_session
           where template_id = :slot::uuid
             and (starts_at at time zone 'America/Argentina/Buenos_Aires')::date
               = ((select starts_at from week order by starts_at limit 1) at time zone 'America/Argentina/Buenos_Aires')::date), 0,
  'cambiar la hora del horario no devuelve el día borrado');

select * from finish();
rollback;
