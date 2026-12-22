-- Comprar créditos sin reservar: pedido de solo compra, confirmar suma créditos con vencimiento,
-- rechazar no toca nada, un solo pedido pendiente, el profe no compra en lo suyo, y la regla de
-- liberar a las 2 h no lo cierra. Usa el seed (profe a1; Ana con 4 créditos, Beto sin créditos).
begin;
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(18);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''

insert into public.price_option (id, business_id, kind, quantity, price_ars, validity_days) values
  ('00000000-0000-4000-8000-0000000000c1', :biz, 'single', 1, 30000, null),
  ('00000000-0000-4000-8000-0000000000c2', :biz, 'pack', 4, 110000, 45);
\set single '''00000000-0000-4000-8000-0000000000c1'''
\set pack4 '''00000000-0000-4000-8000-0000000000c2'''

-- ===== sin datos de cobro no se puede pagar
select pg_temp.login(:ana);
select throws_ok(format($$select public.create_credit_purchase('estudio-gumi', %L::uuid)$$, :pack4),
  'P0001', 'payment_info_missing', 'sin alias del profe no se arma la compra');
reset role;
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values (:biz, 'gumi.estudio', 'Profe Gumi', '5491155551234');

-- ===== validaciones
select pg_temp.login(:ana);
select throws_ok($$select public.create_credit_purchase('no-existe', '00000000-0000-4000-8000-0000000000c2')$$,
  'P0002', 'business_not_found', 'comercio inexistente');
select throws_ok($$select public.create_credit_purchase('estudio-gumi', '00000000-0000-4000-8000-00000000dead')$$,
  'P0001', 'invalid_lines', 'un precio que no existe se rechaza');
reset role;
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.create_credit_purchase('estudio-gumi', '00000000-0000-4000-8000-0000000000c2')$$,
  '42501', 'not authenticated', 'sin sesión no se puede');
reset role;
select pg_temp.login(:teacher);
select throws_ok(format($$select public.create_credit_purchase('estudio-gumi', %L::uuid)$$, :pack4),
  'P0001', 'staff_cannot_book', 'el profe no compra en su propio comercio');
reset role;

-- ===== Ana (con créditos) compra un pack
select pg_temp.login(:ana);
select lives_ok(format($$select public.create_credit_purchase('estudio-gumi', %L::uuid)$$, :pack4),
  'con créditos también puede comprar');
select is((select count(*)::int from public.get_my_payment_requests('estudio-gumi')), 1,
  've su compra como pedido abierto aunque no tenga reservas');
select is((select total_ars from public.get_my_payment_requests('estudio-gumi')), 110000,
  'el monto sale de la base');
select throws_ok(format($$select public.create_credit_purchase('estudio-gumi', %L::uuid)$$, :single),
  'P0001', 'purchase_pending', 'no se paga dos veces mientras hay una compra pendiente');
select is((select has_prices from public.get_my_businesses() limit 1), true, 'Mis comercios sabe que hay precios');
reset role;

-- La liberación de las 2 h no cierra un pedido de solo compra.
select public.release_stale_pending_bookings();
select is((select status::text from public.payment_request where user_id = :ana and purchase_only), 'pending',
  'la regla de 2 h no cierra un pedido de solo compra');

-- ===== el profe lo ve y lo confirma
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_pending_payment_requests(:biz) where user_id = :ana), 1,
  'el profe lo ve en Solicitudes');
select is((select jsonb_array_length(coalesce(bookings, '[]')) from public.get_pending_payment_requests(:biz) where user_id = :ana), 0,
  'sin reservas asociadas');
select lives_ok(format($$select public.confirm_payment_request(%L::uuid)$$,
  (select request_id from public.get_pending_payment_requests(:biz) where user_id = :ana)),
  'confirmar un pedido sin reservas funciona');
reset role;
select is((select sum(l.delta)::int from public.credit_ledger l join public.credit_pack p on p.id = l.pack_id
           where p.user_id = :ana and p.business_id = :biz and p.expires_at > now()), 8,
  'los 4 créditos nuevos se suman a los que tenía (4 + 4)');
select ok(exists (select 1 from public.credit_pack p where p.user_id = :ana and p.quantity = 4
           and p.expires_at > now() + interval '44 days'),'el pack vence a los 45 días de la confirmación');

-- ===== Beto compra y el profe rechaza: no cambia nada
select pg_temp.login(:beto);
select lives_ok(format($$select public.create_credit_purchase('estudio-gumi', %L::uuid)$$, :single), 'Beto compra una clase');
reset role;
select pg_temp.login(:teacher);
select public.reject_payment_request(
  (select request_id from public.get_pending_payment_requests(:biz) where user_id = :beto));
reset role;
select is((select count(*)::int from public.credit_pack where user_id = :beto and business_id = :biz), 0,
  'rechazar no carga créditos');

select * from finish();
rollback;
