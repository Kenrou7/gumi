-- Borrar un pack: solo staff, solo packs, y nunca uno que ya se vendió o espera pago.
-- Usa el seed (comercio 1; profe a1, alumna b1).
begin;
-- Los packs de este test superan el tope del plan Gratis: los planes se prueban en plans_and_limits.test.sql.
update public.app_setting set int_value = 0 where key = 'feature_plans';
select plan(11);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''

insert into public.price_option (id, business_id, kind, quantity, price_ars, validity_days, name) values
  ('00000000-0000-4000-8000-0000000000c1', :biz::uuid, 'pack', 2, 59000, 30, 'Libre'),
  ('00000000-0000-4000-8000-0000000000c2', :biz::uuid, 'pack', 4, 110000, 30, 'Vendido'),
  ('00000000-0000-4000-8000-0000000000c3', :biz::uuid, 'pack', 8, 200000, 30, 'Pendiente'),
  ('00000000-0000-4000-8000-0000000000c4', :biz::uuid, 'pack', 12, 280000, 30, 'Rechazado');
insert into public.payment_request (business_id, user_id, status, total_ars, lines) values
  (:biz::uuid, :ana::uuid, 'confirmed', 110000,
   '[{"option_id":"00000000-0000-4000-8000-0000000000c2","kind":"pack","quantity":4,"price_ars":110000,"count":1}]'),
  (:biz::uuid, :ana::uuid, 'pending', 200000,
   '[{"option_id":"00000000-0000-4000-8000-0000000000c3","kind":"pack","quantity":8,"price_ars":200000,"count":1}]'),
  (:biz::uuid, :ana::uuid, 'rejected', 280000,
   '[{"option_id":"00000000-0000-4000-8000-0000000000c4","kind":"pack","quantity":12,"price_ars":280000,"count":1}]');

-- ===== permisos
select throws_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c1')$$, '42501', null,
  'sin sesión no se borra');
select pg_temp.login(:ana::uuid);
select throws_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c1')$$, '42501', null,
  'una alumna no borra packs');
select throws_ok($$select public.get_sold_price_option_ids('00000000-0000-4000-8000-000000000001')$$, '42501', null,
  'una alumna no ve cuáles se vendieron');

-- ===== el profe
select pg_temp.login(:teacher::uuid);
select is((select array_agg(i order by i) from public.get_sold_price_option_ids(:biz::uuid) i),
  array['00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c3']::uuid[],
  'vendido y con pago pendiente cuentan; el rechazado no');
select throws_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c2')$$, 'P0001', 'option_sold',
  'un pack vendido no se borra');
select throws_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c3')$$, 'P0001', 'option_sold',
  'un pack con pago pendiente no se borra');
select is((select count(*)::int from public.price_option where id in
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c3')), 2,
  'los packs vendidos siguen ahí');
select lives_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c1')$$, 'un pack sin ventas se borra');
select is((select count(*)::int from public.price_option where id = '00000000-0000-4000-8000-0000000000c1'), 0,
  'el pack ya no existe');
select lives_ok($$select public.delete_price_option('00000000-0000-4000-8000-0000000000c4')$$,
  'un pack con solo un pedido rechazado se borra');

-- La clase suelta no se borra por acá.
-- (el seed ya deja una clase suelta en el comercio)
select throws_ok(format('select public.delete_price_option(%L)',
  (select id from public.price_option where kind = 'single' and business_id = :biz::uuid)),
  'P0001', 'not_a_pack', 'la clase suelta no se borra');

select * from finish();
rollback;
