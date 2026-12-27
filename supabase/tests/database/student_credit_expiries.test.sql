-- Créditos vigentes por fecha de vencimiento (carta eYtWPl1p): agrupa por día, de la fecha más
-- próxima a la más lejana, sin contar packs vencidos ni agotados, y solo lo ve el staff del comercio.
begin;
select plan(8);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''

-- Beto: dos packs que vencen el mismo instante (3 y 2, uno con 1 usado), uno más lejano (2),
-- uno ya vencido (5) y uno agotado (4 con 4 usados).
create temp table packs (name text, id uuid, qty int, used int, expires_at timestamptz);
insert into packs values
  ('a', gen_random_uuid(), 3, 1, date_trunc('hour', now()) + interval '15 days'),
  ('b', gen_random_uuid(), 2, 0, date_trunc('hour', now()) + interval '15 days'),
  ('c', gen_random_uuid(), 2, 0, date_trunc('hour', now()) + interval '30 days'),
  ('vencido', gen_random_uuid(), 5, 0, now() - interval '1 day'),
  ('agotado', gen_random_uuid(), 4, 4, now() + interval '20 days');
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
select id, :biz, :beto, qty, expires_at, :teacher from packs;
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
select :biz, :beto, id, qty, 'pack_load', :teacher from packs;
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
select :biz, :beto, id, -used, 'manual_adjustment', :teacher from packs where used > 0;

select pg_temp.login(:teacher);

select is((select count(*)::int from public.get_student_credit_expiries(:biz, :beto)), 2,
  'agrupa por fecha: dos fechas vigentes, sin el pack vencido ni el agotado');
select is((select credits from public.get_student_credit_expiries(:biz, :beto) order by expires_on limit 1), 4,
  'la fecha más próxima suma los saldos de sus packs (2 + 2)');
select is((select credits from public.get_student_credit_expiries(:biz, :beto) order by expires_on desc limit 1), 2,
  'la fecha más lejana trae su saldo');
select ok((select expires_on from public.get_student_credit_expiries(:biz, :beto) order by expires_on limit 1)
          < (select expires_on from public.get_student_credit_expiries(:biz, :beto) order by expires_on desc limit 1),
  'las fechas son distintas y la primera es la más próxima');
select is((select coalesce(sum(credits), 0)::int from public.get_student_credit_expiries(:biz, :beto)),
  (select credits from public.get_students_overview(:biz) where user_id = :beto),
  'el total coincide con los créditos que muestra la lista de alumnos');

select pg_temp.login(:ana);
select throws_ok(format($$select * from public.get_student_credit_expiries(%L, %L)$$, :biz, :beto), '42501',
  null, 'una alumna no puede verlo');

reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok(format($$select * from public.get_student_credit_expiries(%L, %L)$$, :biz, :beto), '42501',
  null, 'sin sesión tampoco');

reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select throws_ok(format($$select * from public.get_student_credit_expiries(%L, %L)$$, :biz, :beto), '42501',
  null, 'el staff de otro comercio no lo ve');

select * from finish();
rollback;
