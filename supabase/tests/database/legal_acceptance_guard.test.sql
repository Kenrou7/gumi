-- Textos legales sin aceptar: quien tiene perfil y no aceptó la versión vigente no reserva ni pide
-- un pago; al aceptar vuelve a poder. Las cuentas sin perfil (seed) y sin sesión no se evalúan.
begin;
select plan(7);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set slot '''00000000-0000-4000-8000-0000000000f1'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values (:slot, :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5);

select is((select count(*)::int from public.legal_current_version), 2, 'hay versión vigente de términos y privacidad');

-- Ana (con créditos en el seed) ya pasó por el alta, pero con una versión vieja.
insert into public.profile (user_id, full_name) values (:ana, 'Ana Alfarería');
insert into public.legal_acceptance (user_id, kind, version)
values (:ana, 'terms', 'vieja'), (:ana, 'privacy', 'vieja');

select pg_temp.login(:ana);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'P0001', 'legal_not_accepted', 'sin aceptar los textos vigentes no reserva');
reset role;

-- Con solo uno de los dos textos al día tampoco.
insert into public.legal_acceptance (user_id, kind, version)
select :ana, 'terms', version from public.legal_current_version where kind = 'terms';
select pg_temp.login(:ana);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'P0001', 'legal_not_accepted', 'con un solo texto al día sigue sin reservar');
reset role;

select pg_temp.login(:ana);
select lives_ok($$insert into public.legal_acceptance (user_id, kind, version)
  select '00000000-0000-4000-8000-0000000000b1', 'privacy', version
  from public.legal_current_version where kind = 'privacy'$$,
  'aceptar los textos nuevos siempre se puede');
select lives_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'aceptados los vigentes, reserva');
reset role;

-- Beto (seed, sin perfil) no se evalúa: sigue como antes.
select pg_temp.login(:beto);
select lives_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'una cuenta sin perfil no se evalúa');
reset role;

-- La baja y la descarga de datos no dependen de la aceptación.
delete from public.legal_acceptance where user_id = :ana and version <> 'vieja';
select pg_temp.login(:ana);
select lives_ok($$select public.export_my_data()$$, 'sin aceptar igual descarga sus datos');
reset role;

select * from finish();
rollback;
