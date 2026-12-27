-- Cerrar días: vista previa, cancelación en bloque con devolución de créditos, permisos,
-- generación que saltea los días cerrados y borrado de un cierre. Seed: comercio 1, profe a1,
-- Ana con un pack de 4 créditos.
begin;
select plan(23);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Hoy en Buenos Aires: current_date usa UTC y entre las 21:00 y las 00:00 locales ya es otro día.
create function pg_temp.bue_today() returns date language sql stable as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_in1 '''00000000-0000-4000-8000-0000000000f1'''
\set s_in2 '''00000000-0000-4000-8000-0000000000f2'''
\set s_out '''00000000-0000-4000-8000-0000000000f3'''
\set s_free '''00000000-0000-4000-8000-0000000000f4'''

-- Días locales de Buenos Aires: el rango a cerrar es de hoy+20 a hoy+22; hoy+30 queda afuera.
create temp table days as select
  ((now() at time zone 'America/Argentina/Buenos_Aires')::date + 20) as d_from,
  ((now() at time zone 'America/Argentina/Buenos_Aires')::date + 22) as d_to;
grant select on days to authenticated;

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
select v.id, :biz, :instr, v.title,
       ((d.d_from + v.plus + time '15:00') at time zone 'America/Argentina/Buenos_Aires'),
       ((d.d_from + v.plus + time '16:00') at time zone 'America/Argentina/Buenos_Aires'), 5
from days d, (values
  (:s_in1::uuid, 'Dentro 1', 0), (:s_in2::uuid, 'Dentro 2', 2),
  (:s_out::uuid, 'Fuera', 10), (:s_free::uuid, 'Dentro sin reservas', 1)
) v(id, title, plus);

-- Las clases que genera el horario semanal del seed caen en el rango según el día de la semana
-- de hoy: se sacan (todo se deshace al final) para contar solo las de este test.
delete from public.class_session
where business_id = :biz
  and id not in (:s_in1, :s_in2, :s_out, :s_free)
  and starts_at >= (select d_from from days)::timestamp at time zone 'America/Argentina/Buenos_Aires'
  and starts_at < ((select d_to from days) + 1)::timestamp at time zone 'America/Argentina/Buenos_Aires';

-- Ana reserva con crédito las dos primeras (pack del seed) y una afuera del rango.
select pg_temp.login(:ana);
select public.book_session(:s_in1);
select public.book_session(:s_in2);
select public.book_session(:s_out);
reset role;
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :ana), 1,
  'Ana gastó 3 de 4 créditos');

-- ===== permisos
select throws_ok($$select * from public.preview_close_days('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() + 20, pg_temp.bue_today() + 22)$$,
  '42501', null, 'sin sesión no hay vista previa');
select pg_temp.login(:ana);
select throws_ok($$select * from public.close_days('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() + 20, pg_temp.bue_today() + 22, null)$$,
  '42501', null, 'una alumna no cierra días');
select throws_ok($$insert into public.closed_period (business_id, from_day, to_day)
  values ('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() + 20, pg_temp.bue_today() + 22)$$,
  '42501', null, 'no se escribe un cierre con un insert directo');
select is((select count(*)::int from public.closed_period), 0, 'una alumna no lee los cierres');
reset role;

-- ===== vista previa y validaciones
select pg_temp.login(:teacher);
select results_eq(
  $$select * from public.preview_close_days('00000000-0000-4000-8000-000000000001', (select d_from from days), (select d_to from days))$$,
  $$values (3, 2)$$, 'la vista previa cuenta 3 clases y 2 reservas, sin tocar la de afuera');
select is((select count(*)::int from public.class_session where status = 'cancelled' and id in (:s_in1, :s_in2)), 0,
  'la vista previa no cancela nada');
select throws_ok($$select * from public.preview_close_days('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() + 22, pg_temp.bue_today() + 20)$$,
  'P0001', 'invalid_range', 'el hasta no puede ser antes que el desde');
select throws_ok($$select * from public.preview_close_days('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() - 3, pg_temp.bue_today() + 1)$$,
  'P0001', 'past_range', 'no se cierran días que ya pasaron');
select throws_ok($$select * from public.close_days('00000000-0000-4000-8000-000000000001', (select d_from from days), (select d_to from days), repeat('x', 61))$$,
  'P0001', 'invalid_reason', 'el motivo tiene un largo máximo');
reset role;

-- ===== cerrar
select pg_temp.login(:teacher);
create temp table closed as
  select * from public.close_days(:biz, (select d_from from days), (select d_to from days), '  Vacaciones ');
grant select on closed to authenticated;
select results_eq($$select sessions, bookings from closed$$, $$values (3, 2)$$,
  'cerrar devuelve cuántas clases y reservas canceló');
select is((select reason from public.closed_period where id = (select period_id from closed)), 'Vacaciones',
  'queda guardado con el motivo recortado');
select throws_ok($$select * from public.close_days('00000000-0000-4000-8000-000000000001', pg_temp.bue_today() + 22, pg_temp.bue_today() + 25, null)$$,
  'P0001', 'overlaps_existing', 'un cierre que se pisa con otro se rechaza');
reset role;

select is((select count(*)::int from public.class_session where status = 'cancelled' and id in (:s_in1, :s_in2, :s_free)), 3,
  'las clases del rango quedan canceladas');
select is((select status::text from public.class_session where id = :s_out), 'scheduled',
  'la de afuera sigue en pie');
select is((select count(*)::int from public.booking where session_id in (:s_in1, :s_in2) and status = 'cancelled'), 2,
  'las reservas del rango se cancelan');
select is((select coalesce(sum(delta), 0)::int from public.credit_ledger where user_id = :ana), 3,
  'Ana recupera los 2 créditos de las clases cerradas (gastó solo 1)');
select is((select count(*)::int from public.notification where user_id = :ana and kind = 'class_cancelled'), 2,
  'cada alumno recibe el aviso de clase cancelada');

-- ===== la generación respeta el cierre
delete from public.class_session where template_id is not null and business_id = :biz;
select public.generate_class_sessions(:biz, 12);
select is((select count(*)::int from public.class_session s
           where s.template_id is not null and (s.starts_at at time zone 'America/Argentina/Buenos_Aires')::date
             between (select d_from from days) and (select d_to from days)), 0,
  'no se vuelven a generar clases en los días cerrados');

-- ===== borrar el cierre
select pg_temp.login(:teacher);
select is(public.delete_closed_period((select period_id from closed)), 3, 'borrar el cierre reactiva las 3 clases');
reset role;
select is((select status::text from public.class_session where id = :s_in1), 'scheduled', 'la clase vuelve a estar programada');
select is((select status::text from public.booking where user_id = :ana and session_id = :s_in1), 'cancelled',
  'pero la reserva cancelada no se restaura');
select is((select count(*)::int from public.closed_period), 0, 'el cierre ya no existe');

select * from finish();
rollback;
