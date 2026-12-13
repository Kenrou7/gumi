-- Reportes y sugerencias: cada persona inserta los suyos, nadie los lee desde el cliente,
-- hay tope diario por persona y el largo y el contexto tienen límites.
begin;
select plan(13);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''

select is((select relrowsecurity from pg_class where oid = 'public.feedback'::regclass), true, 'feedback tiene RLS');

-- ===== Sin sesión
set local role anon;
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'problem', 'hola')$f$, :ana),
  '42501', null, 'sin sesión no se puede enviar nada');
reset role;

-- ===== Ana envía lo suyo
select pg_temp.login(:ana);
select lives_ok(
  format($f$insert into public.feedback (user_id, kind, message, contact_ok, context)
            values (%L, 'problem', 'No me carga la agenda', true, '{"screen":"/perfil","role":"alumno"}')$f$, :ana),
  'Ana puede enviar un reporte propio');
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'problem', 'a nombre de otro')$f$, :beto),
  '42501', null, 'no puede enviar a nombre de otra persona');

-- ===== Nadie lee desde el cliente
select throws_ok('select * from public.feedback', '42501', null, 'una persona logueada no puede leer los reportes (ni los suyos)');
select throws_ok($$update public.feedback set message = 'x'$$, '42501', null, 'tampoco editarlos');
select throws_ok($$delete from public.feedback$$, '42501', null, 'ni borrarlos');

-- ===== Validaciones
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'problem', '   ')$f$, :ana),
  '23514', null, 'el texto no puede estar vacío');
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'suggestion', repeat('a', 2001))$f$, :ana),
  '23514', null, 'el texto tiene largo máximo (2000)');
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'otro', 'hola')$f$, :ana),
  '23514', null, 'el tipo es Problema o Sugerencia');
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message, context) values (%L, 'problem', 'hola', jsonb_build_object('x', repeat('a', 2100)))$f$, :ana),
  '23514', null, 'el contexto adjunto tiene tope de tamaño');

-- ===== Tope diario: 5 por persona y por día (Ana ya mandó 1)
select lives_ok(
  format($f$insert into public.feedback (user_id, kind, message) select %L, 'suggestion', 'idea ' || g from generate_series(1, 4) g$f$, :ana),
  'Ana llega a 5 envíos en el día');
select throws_ok(
  format($f$insert into public.feedback (user_id, kind, message) values (%L, 'problem', 'uno más')$f$, :ana),
  'P0001', 'feedback_daily_limit', 'el sexto del día se rechaza');

select * from finish();
rollback;
