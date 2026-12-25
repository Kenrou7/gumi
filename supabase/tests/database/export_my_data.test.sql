-- Descargar mis datos: devuelve todo lo propio y nada de otras personas.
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

insert into public.profile (user_id, full_name, phone) values
  (:ana, 'Ana Export', '+54 9 11 5555-0001'), (:beto, 'Beto Secreto', '+54 9 11 5555-0002');
-- Términos y privacidad vigentes de cada una (hace falta para reservar).
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c;
insert into public.feedback (user_id, kind, message) values (:ana, 'problem', 'Mi reporte'), (:beto, 'problem', 'Reporte ajeno');
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Clase compartida', now() + interval '3 days', now() + interval '3 days 1 hour', 5);

select pg_temp.login(:ana);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');
select pg_temp.login(:beto);
select * from public.book_session('00000000-0000-4000-8000-0000000000f1');

select pg_temp.login(:ana);
create temp table export as select public.export_my_data() as d;
grant select on export to authenticated;

select is(d #>> '{profile,full_name}', 'Ana Export', 'trae su perfil') from export;
select is(jsonb_array_length(d -> 'bookings'), 1, 'trae su reserva (una sola)') from export;
select is(d #>> '{bookings,0,class}', 'Clase compartida', 'la reserva dice de qué clase es') from export;
select cmp_ok(jsonb_array_length(d -> 'credit_movements'), '>=', 1, 'trae sus movimientos de créditos') from export;
select is(jsonb_array_length(d -> 'legal_acceptances'), 2, 'trae solo sus aceptaciones legales (términos y privacidad)') from export;
select is(jsonb_array_length(d -> 'memberships'), 1, 'trae sus comercios') from export;
select is(jsonb_array_length(d -> 'feedback'), 1, 'trae solo sus reportes y sugerencias') from export;
select is(position('Beto' in d::text) + position('5555-0002' in d::text), 0,
  'no aparece nada de otro alumno de la misma clase') from export;

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$select public.export_my_data()$$, '42501', null, 'sin sesión no se puede');

select * from finish();
rollback;
