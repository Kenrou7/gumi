-- Franjas de disponibilidad: RLS (solo el staff), choques, bordes y franjas de un día.
-- Usa el seed (comercio 1; profe a1, alumna b1) y un comercio B con su dueño.
begin;
select plan(30);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Franjas de un día como "08:00-09:00,16:00-20:00".
create function pg_temp.windows_on(p_day date) returns text language sql as $$
  select coalesce(string_agg(to_char(start_time, 'HH24:MI') || '-' || to_char(end_time, 'HH24:MI'), ',' order by start_time), '')
  from public.business_windows_on('00000000-0000-4000-8000-000000000001', p_day) $$;

\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set owner_b '''00000000-0000-4000-8000-0000000000c1'''
\set biz '''00000000-0000-4000-8000-000000000001'''
\set biz_b '''00000000-0000-4000-8000-000000000002'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :owner_b, 'authenticated', 'authenticated', 'dueno-b@gumi.test');
insert into public.business (id, name, slug, owner_id) values (:biz_b, 'Comercio B', 'comercio-b', :owner_b);

-- ===== el profe administra las franjas de su comercio (viernes = 5)
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 5, '08:00', '09:00'),
         ('00000000-0000-4000-8000-000000000001', 5, '16:00', '20:00')$$, 'el profe carga franjas');
select lives_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 5, '20:00', '24:00')$$, 'pegadas (el fin de una es el inicio de otra) no se pisan y vale hasta las 24');
select lives_ok($$update public.availability_window set end_time = '10:00' where start_time = '08:00'$$, 'edita una franja');
select throws_ok($$update public.availability_window set end_time = '16:30' where start_time = '08:00'$$, 'P0001', 'overlap',
  'editarla para pisar otra falla');
select throws_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 5, '09:00', '17:00')$$, 'P0001', 'overlap', 'una franja que pisa otras dos falla');
select throws_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 5, '17:00', '18:00')$$, 'P0001', 'overlap', 'una franja contenida en otra falla');
select lives_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 4, '08:00', '10:00')$$, 'el mismo horario otro día de la semana va');
select throws_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 1, '10:00', '10:00')$$, '23514', null, 'el fin tiene que ser después del inicio');
select throws_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 7, '10:00', '11:00')$$, '23514', null, 'el día de la semana va de 0 a 6');
select throws_ok($$update public.availability_window set business_id = '00000000-0000-4000-8000-000000000002'
  where weekday = 4$$, '42501', null, 'no se puede pasar una franja a otro comercio');

-- ===== reemplazar el día completo en una sola llamada
select lives_ok($$select public.replace_weekday_windows('00000000-0000-4000-8000-000000000001', 4,
  array['09:00', '14:00']::time[], array['12:00', '15:00']::time[])$$, 'reemplaza las franjas de un día');
select is((select string_agg(to_char(start_time, 'HH24:MI') || '-' || to_char(end_time, 'HH24:MI'), ',' order by start_time)
  from public.availability_window where weekday = 4), '09:00-12:00,14:00-15:00', 'quedaron las nuevas y se fueron las viejas');
select throws_ok($$select public.replace_weekday_windows('00000000-0000-4000-8000-000000000001', 4,
  array['09:00', '10:00']::time[], array['12:00', '11:00']::time[])$$, 'P0001', 'overlap', 'si choca, falla');
select is((select count(*)::int from public.availability_window where weekday = 4), 2, 'y el día queda como estaba (no a medias)');
select lives_ok($$select public.replace_weekday_windows('00000000-0000-4000-8000-000000000001', 4, '{}', '{}')$$, 'sin franjas vacía el día');

-- ===== excepciones: viernes 2027-03-05 (cerrado), 2027-03-12 (extra), 2027-03-19 (extra + extra)
select lives_ok($$insert into public.availability_exception (business_id, day, kind)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-05', 'closed')$$, 'cierra un día');
select throws_ok($$insert into public.availability_exception (business_id, day, kind)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-05', 'closed')$$, '23505', null, 'un solo cierre por día');
select throws_ok($$insert into public.availability_exception (business_id, day, kind, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-05', 'extra', '10:00', '12:00')$$, 'P0001', 'day_closed_conflict',
  'no se suma una franja extra a un día cerrado');
select throws_ok($$insert into public.availability_exception (business_id, day, kind, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'closed', '10:00', '12:00')$$, '23514', null,
  'un cierre no lleva horas');
select throws_ok($$insert into public.availability_exception (business_id, day, kind)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'extra')$$, '23514', null, 'una franja extra necesita horas');
select lives_ok($$insert into public.availability_exception (business_id, day, kind, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'extra', '10:00', '12:00'),
         ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'extra', '12:00', '13:00')$$, 'dos extra pegadas van');
select throws_ok($$insert into public.availability_exception (business_id, day, kind, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'extra', '11:00', '11:30')$$, 'P0001', 'overlap', 'dos extra que se pisan fallan');
select throws_ok($$insert into public.availability_exception (business_id, day, kind)
  values ('00000000-0000-4000-8000-000000000001', '2027-03-12', 'closed')$$, 'P0001', 'day_closed_conflict',
  'no se cierra un día que tiene franjas extra');

-- ===== franjas de un día (función interna: la llama la base, no la API)
reset role;
select is(pg_temp.windows_on('2027-03-19'), '08:00-10:00,16:00-20:00,20:00-24:00'::text, 'un viernes común: las de la semana');
select is(pg_temp.windows_on('2027-03-05'), '', 'un día cerrado no tiene franjas aunque la semana las tenga');
select is(pg_temp.windows_on('2027-03-12'), '08:00-10:00,10:00-12:00,12:00-13:00,16:00-20:00,20:00-24:00'::text,
  'las extra se suman a las de la semana');
select is(pg_temp.windows_on('2027-03-15'), '', 'un lunes sin franjas no tiene horarios');

-- ===== aislamiento
reset role;
select pg_temp.login(:owner_b::uuid);
select is((select count(*)::int from public.availability_window) + (select count(*)::int from public.availability_exception), 0,
  'el dueño de B no ve franjas ni excepciones de A');
select throws_ok($$insert into public.availability_window (business_id, weekday, start_time, end_time)
  values ('00000000-0000-4000-8000-000000000001', 2, '08:00', '09:00')$$, '42501', null, 'el dueño de B no escribe en A');
reset role;
select pg_temp.login(:ana::uuid);
select is((select count(*)::int from public.availability_window) + (select count(*)::int from public.availability_exception), 0,
  'una alumna no ve las franjas crudas');

select * from finish();
rollback;
