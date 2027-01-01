-- Suscripciones 1/4: planes, clientes activos, límites de clientes y de packs, prueba premium y
-- el interruptor 'feature_plans' (apagado no corre nada). Usa el seed (comercio 1, profe a1,
-- Ana b1 con un pack cargado = la única clienta activa).
begin;
select plan(44);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- n clientes nuevos con un pack cargado ahora (cuentan como activos).
create function pg_temp.add_clients(p_business uuid, p_prefix text, p_count integer) returns void
language plpgsql as $$
declare
  v_user uuid;
  v_pack uuid;
  i integer;
begin
  for i in 1..p_count loop
    v_user := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email)
    values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
            p_prefix || i || '@seed.gumi.test');
    insert into public.membership (business_id, user_id, full_name) values (p_business, v_user, p_prefix || i);
    insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
    values (p_business, v_user, 4, now() + interval '30 days', '00000000-0000-4000-8000-0000000000a1')
    returning id into v_pack;
    insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason)
    values (p_business, v_user, v_pack, 4, 'pack_load');
  end loop;
end $$;

-- Cuántas veces figura Estudio Gumi en Explorar para alguien sin sesión (el profe no se ve a sí mismo).
create function pg_temp.explore_count() returns integer language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  return (select count(*)::int from public.list_public_businesses() where slug = 'estudio-gumi');
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''

update public.business set listed_in_explore = true where id = :biz::uuid;

-- ---------------------------------------------------------------- planes en la base
select is((select array[max_active_members::text, max_packs::text, price_ars::text] from public.plan where code = 'free'),
  array['30', '1', '0'], 'Gratis: 30 clientes, 1 pack');
select is((select array[max_active_members::text, max_packs::text, price_ars::text] from public.plan where code = 'intermediate'),
  array['500', '5', '34900'], 'Intermedio: 500 clientes, 5 packs, $34.900');
select is((select array[coalesce(max_active_members::text, 'sin tope'), coalesce(max_packs::text, 'sin tope'), price_ars::text, featured::text]
  from public.plan where code = 'high'),
  array['sin tope', 'sin tope', '44900', 'true'], 'Alto: sin tope, $44.900, destacado');
select is((select count(*)::int from public.plan where code in ('basic', 'deluxe')), 0, 'los planes viejos ya no están');

-- ---------------------------------------------------------------- clientes activos
select is(public.count_active_clients(:biz::uuid), 1, 'Ana es la única clienta activa');
insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
values (:biz::uuid, :beto::uuid, 4, now() + interval '30 days', :teacher::uuid);
insert into public.credit_ledger (business_id, user_id, delta, reason, created_at)
values (:biz::uuid, :beto::uuid, 4, 'pack_load', now() - interval '8 months');
select is(public.count_active_clients(:biz::uuid), 1, 'un crédito de hace 8 meses queda fuera de la ventana de 6');
update public.app_setting set int_value = 12 where key = 'active_client_window_months';
select is(public.count_active_clients(:biz::uuid), 2, 'la ventana se cambia en la base');
update public.app_setting set int_value = 6 where key = 'active_client_window_months';
insert into public.credit_ledger (business_id, user_id, delta, reason) values (:biz::uuid, :beto::uuid, -1, 'expiration');
select is(public.count_active_clients(:biz::uuid), 1, 'que se venza un crédito no vuelve activo a nadie');
insert into public.credit_ledger (business_id, user_id, delta, reason) values (:biz::uuid, :beto::uuid, 1, 'manual_adjustment');
select is(public.count_active_clients(:biz::uuid), 2, 'un crédito sumado a mano vuelve activo a un cliente');
update public.membership set status = 'blocked' where business_id = :biz::uuid and user_id = :beto::uuid;
select is(public.count_active_clients(:biz::uuid), 1, 'un cliente bloqueado no cuenta');
update public.membership set status = 'active' where business_id = :biz::uuid and user_id = :beto::uuid;

-- ---------------------------------------------------------------- conteo guardado
select public.refresh_active_client_counts();
select is((select active_clients from public.business_client_stats where business_id = :biz::uuid), 2,
  'pg_cron guarda el conteo por comercio');
select pg_temp.login(:ana::uuid);
select is((select count(*)::int from public.business_client_stats), 0, 'un cliente no lee el conteo del comercio');
reset role;
select pg_temp.login(:teacher::uuid);
select is((select count(*)::int from public.business_client_stats), 1, 'el profe lee el del suyo');
reset role;

-- ---------------------------------------------------------------- apagado: no corre ningún límite
update public.app_setting set int_value = 0 where key = 'feature_plans';
select pg_temp.add_clients(:biz::uuid, 'off', 40);
select public.refresh_active_client_counts();
select ok(public.accepts_new_clients(:biz::uuid), 'apagado: sigue sumando clientes con más de 30');
select ok(public.business_exhibited(:biz::uuid), 'apagado: sigue en Explorar con más de 30');
select ok(not public.business_featured(:biz::uuid), 'apagado: nadie es destacado');
select is(pg_temp.explore_count(), 1, 'apagado: figura en la lista de Explorar');
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days, name)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 2, 1000, 30, 'A'), ('00000000-0000-4000-8000-000000000001', 'pack', 4, 2000, 30, 'B')$$,
  'apagado: se crean todos los packs que se quiera');
select is((select enabled from public.get_plan_status('00000000-0000-4000-8000-000000000001')), false,
  'apagado: la pantalla no muestra nada de planes');
reset role;
delete from public.price_option where kind = 'pack';
delete from public.membership where user_id in (select id from auth.users where email like 'off%@seed.gumi.test');
select public.refresh_active_client_counts();

-- ---------------------------------------------------------------- prendido: límite de clientes (Gratis = 30)
update public.app_setting set int_value = 1 where key = 'feature_plans';
select pg_temp.add_clients(:biz::uuid, 'on', 28);  -- Ana + Beto + 28 = 30
select public.refresh_active_client_counts();
select ok(not public.accepts_new_clients(:biz::uuid), 'con 30 de 30 no suma clientes nuevos');
select ok(public.business_exhibited(:biz::uuid), 'con 30 de 30 todavía figura en Explorar');
select is(pg_temp.explore_count(), 1, 'y en la lista');
select pg_temp.add_clients(:biz::uuid, 'over', 1);
select public.refresh_active_client_counts();
select ok(not public.business_exhibited(:biz::uuid), 'con 31 sale de Explorar');
select pg_temp.login(:teacher::uuid);
select is((select array[state, exhibited::text, accepting_clients::text] from public.get_plan_status('00000000-0000-4000-8000-000000000001')),
  array['over', 'false', 'false'], 'el profe ve que pasó el límite');
reset role;
select is(pg_temp.explore_count(), 0, 'no aparece en la lista de Explorar');
select is((select count(*)::int from public.list_business_tags() where name = 'torno'), 0, 'ni cuenta en sus etiquetas');

-- Un cliente que ya está sigue reservando; uno nuevo no entra.
insert into auth.users (instance_id, id, aud, role, email)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'nuevo@seed.gumi.test');
insert into public.profile (user_id, full_name) values ('00000000-0000-4000-8000-0000000000d1', 'Nuevo');
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select throws_ok($$select public.join_business('estudio-gumi')$$, 'P0001', 'member_limit_reached', 'un cliente nuevo no entra');
select is(public.get_public_accepting_clients('estudio-gumi'), false, 'la pantalla del link sabe que no suma clientes');
reset role;
select pg_temp.login(:ana::uuid);
select lives_ok($$select public.join_business('estudio-gumi')$$, 'uno que ya está sigue adentro');
reset role;

-- ---------------------------------------------------------------- packs (Gratis = 1)
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days, name)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 2, 1000, 30, 'A')$$, 'el primer pack entra en el plan Gratis');
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days, name)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 4, 2000, 30, 'B')$$, 'P0001', 'pack_limit_reached',
  'el segundo no: lo valida la base');
reset role;
insert into public.price_option (business_id, kind, quantity, price_ars, validity_days, name, active)
values (:biz::uuid, 'pack', 4, 2000, 30, 'B', false);
select pg_temp.login(:teacher::uuid);
select throws_ok($$update public.price_option set active = true where name = 'B'$$, 'P0001', 'pack_limit_reached',
  'tampoco se puede reactivar uno pasado el límite');
select lives_ok($$update public.price_option set price_ars = 1500 where name = 'A'$$, 'editar el que ya cuenta sí se puede');
reset role;

-- ---------------------------------------------------------------- prueba premium
select pg_temp.login(:ana::uuid);
select throws_ok($$select public.start_premium_trial('00000000-0000-4000-8000-000000000001', true)$$, '42501', 'forbidden',
  'solo el dueño la activa');
reset role;
select pg_temp.login(:teacher::uuid);
select throws_ok($$select public.start_premium_trial('00000000-0000-4000-8000-000000000001', false)$$, 'P0001', 'consent_required',
  'sin consentimiento no se activa');
select ok(public.start_premium_trial('00000000-0000-4000-8000-000000000001', true) > now() + interval '13 days',
  'con consentimiento dura 14 días');
select throws_ok($$select public.start_premium_trial('00000000-0000-4000-8000-000000000001', true)$$, 'P0001', 'trial_already_used',
  'una sola vez por comercio');
reset role;
select ok(public.accepts_new_clients(:biz::uuid) and public.business_exhibited(:biz::uuid),
  'durante la prueba rige el plan Intermedio: con 31 de 500 suma y figura');
select pg_temp.login(:teacher::uuid);
select lives_ok($$update public.price_option set active = true where name = 'B'$$, 'durante la prueba caben 5 packs');
select public.dev_expire_premium_trial('00000000-0000-4000-8000-000000000001');
reset role;
select public.refresh_active_client_counts();
select ok(not public.business_exhibited(:biz::uuid) and not public.accepts_new_clients(:biz::uuid),
  'vencida la prueba vuelve al plan Gratis: fuera de Explorar y sin clientes nuevos');
select is((select count(*)::int from public.price_option where kind = 'pack' and active), 2,
  'al bajar de plan conserva los packs que tenía');
select pg_temp.login(:teacher::uuid);
select throws_ok($$select public.start_premium_trial('00000000-0000-4000-8000-000000000001', true)$$, 'P0001', 'trial_already_used',
  'vencida, no se repite');
reset role;

-- ---------------------------------------------------------------- plan Alto: destacado
update public.subscription set plan_id = (select id from public.plan where code = 'high') where business_id = :biz::uuid;
select ok(public.business_featured(:biz::uuid) and public.business_exhibited(:biz::uuid),
  'el plan Alto es destacado y no tiene tope');
select is(public.get_featured_slugs(array['estudio-gumi', 'otro']), array['estudio-gumi'], 'el sello lo ven los destacados');

select * from finish();
rollback;
