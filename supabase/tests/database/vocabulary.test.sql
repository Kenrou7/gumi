-- Vocabulario por comercio (7jiF5TQF): palabras de lo que se reserva (actividad) y de quienes
-- reservan (comercio), con validación en la base y valores neutros por defecto.
begin;
select plan(16);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set instr '''00000000-0000-4000-8000-000000000011'''

-- Validación de palabras.
select ok(public.is_valid_vocab_word('sesión'), 'acepta tildes');
select ok(public.is_valid_vocab_word('clase de yoga'), 'acepta espacios entre palabras');
select ok(not public.is_valid_vocab_word('clase2'), 'rechaza números');
select ok(not public.is_valid_vocab_word(' clase'), 'rechaza espacios en los bordes');
select ok(not public.is_valid_vocab_word('una palabra demasiado larga'), 'rechaza más de 20 letras');
select ok(not public.is_valid_vocab_word(''), 'rechaza vacío');

-- Opciones del menú: las ve cualquiera.
select is((select count(*)::int from public.vocabulary_option where kind = 'bookable'), 4, 'cuatro opciones de lo que se reserva');
select is((select count(*)::int from public.vocabulary_option where kind = 'booker'), 3, 'tres opciones de quienes reservan');

-- Lo existente conserva clase/alumnos (seed); un comercio nuevo arranca neutro.
select is((select booker_plural from public.business where id = :biz), 'alumnos', 'el comercio de prueba habla de alumnos');
select is((select a.singular from public.class_template t join public.activity a on a.id = t.activity_id limit 1),
  'clase', 'sus horarios hablan de clases');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-0000000000c1', 'Nuevo', 'nuevo', :teacher);
select is((select booker_plural from public.business where id = '00000000-0000-4000-8000-0000000000c1'), 'clientes',
  'un comercio nuevo arranca con clientes');

-- Un horario sin palabra queda en "turno"; la sesión hereda la del horario.
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c1', :teacher, 'Profe');
insert into public.class_template (id, business_id, instructor_id, title, weekday, start_time, duration_minutes)
values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000c1',
        '00000000-0000-4000-8000-0000000000c2', 'Masajes', 2, '10:00', 60);
select is((select a.singular from public.class_template t join public.activity a on a.id = t.activity_id
  where t.id = '00000000-0000-4000-8000-0000000000c3'), 'turno', 'sin elegir, un horario nuevo habla de turnos');
select is((select count(distinct s.activity_id)::int from public.class_session s
  where s.template_id = '00000000-0000-4000-8000-0000000000c3'), 1, 'sus sesiones usan la misma actividad');

-- get_or_create_activity: solo el profe, normaliza y no duplica.
select pg_temp.login(:ana);
select throws_ok($$select public.get_or_create_activity('00000000-0000-4000-8000-000000000001', 'sesión', 'sesiones', 'f')$$,
  '42501', 'forbidden', 'una alumna no crea actividades');
select pg_temp.login(:teacher);
select is(public.get_or_create_activity(:biz, ' Sesión ', 'sesiones', 'f'), public.get_or_create_activity(:biz, 'sesión', 'sesiones', 'f'),
  'normaliza y devuelve la misma actividad');
select throws_ok($$select public.get_or_create_activity('00000000-0000-4000-8000-000000000001', 'sesión1', 'sesiones', 'f')$$,
  'P0001', 'invalid_word', 'rechaza palabras inválidas');

select * from finish();
rollback;
