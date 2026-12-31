-- Registro de pagos que no se borra, historial de packs y pagos de Gumi.
-- Usa el seed (comercio 1; profe a1, alumna b1).
begin;
select plan(24);

\set biz '''00000000-0000-4000-8000-000000000001'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set opt '''00000000-0000-4000-8000-0000000000d1'''

insert into public.price_option (id, business_id, kind, quantity, price_ars, validity_days, name)
values (:opt::uuid, :biz::uuid, 'pack', 4, 100000, 30, 'Cuatro');

-- ===== versiones de packs
select is((select count(*)::int from public.price_option_version where option_id = :opt::uuid and valid_to is null),
  1, 'un pack nuevo abre su primera versión vigente');

-- Un pedido guarda la versión exacta que compró.
insert into public.payment_request (id, business_id, user_id, status, total_ars, lines)
values ('00000000-0000-4000-8000-0000000000e1', :biz::uuid, :ana::uuid, 'pending', 100000,
  '[{"option_id":"00000000-0000-4000-8000-0000000000d1","kind":"pack","quantity":4,"price_ars":100000,"count":1}]');
select is((select r.lines -> 0 ->> 'version_id' from public.payment_request r
           where r.id = '00000000-0000-4000-8000-0000000000e1'),
  (select v.id::text from public.price_option_version v where v.option_id = :opt::uuid and v.valid_to is null),
  'el pedido apunta a la versión vigente al comprar');

update public.price_option set price_ars = 120000 where id = :opt::uuid;
select is((select count(*)::int from public.price_option_version where option_id = :opt::uuid), 2,
  'cambiar el precio crea una versión nueva');
select is((select count(*)::int from public.price_option_version where option_id = :opt::uuid and valid_to is null),
  1, 'queda una sola versión vigente');
select is((select v.price_ars from public.price_option_version v where v.option_id = :opt::uuid and v.valid_to is null),
  120000, 'la vigente tiene el precio nuevo');
select is((select v.price_ars from public.price_option_version v where v.option_id = :opt::uuid and v.valid_to is not null),
  100000, 'la anterior quedó cerrada con su precio');
select is((select r.lines -> 0 ->> 'version_id' from public.payment_request r
           where r.id = '00000000-0000-4000-8000-0000000000e1'),
  (select v.id::text from public.price_option_version v where v.option_id = :opt::uuid and v.valid_to is not null),
  'el pedido viejo sigue apuntando a la versión que compró');

update public.price_option set position = 9 where id = :opt::uuid;
select is((select count(*)::int from public.price_option_version where option_id = :opt::uuid), 2,
  'un cambio que no toca precio ni condiciones no crea versión');
update public.price_option set active = false where id = :opt::uuid;
select is((select count(*)::int from public.price_option_version where option_id = :opt::uuid and not active), 1,
  'dar de baja el pack queda en la historia');

-- ===== pedidos: eventos y sin cascade
select is((select count(*)::int from public.payment_event where payment_request_id = '00000000-0000-4000-8000-0000000000e1'),
  1, 'el pedido nuevo deja su evento de alta');
update public.payment_request set status = 'confirmed', resolved_at = now()
where id = '00000000-0000-4000-8000-0000000000e1';
select is((select e.status_from || '>' || e.status_to from public.payment_event e
           where e.payment_request_id = '00000000-0000-4000-8000-0000000000e1' and e.kind = 'status_changed'),
  'pending>confirmed', 'el cambio de estado del pedido queda registrado');

select throws_ok($$delete from public.business where id = '00000000-0000-4000-8000-000000000001'$$, '23503', null,
  'un comercio con pagos no se borra');
select lives_ok($$delete from public.membership where business_id = '00000000-0000-4000-8000-000000000001'
  and user_id = '00000000-0000-4000-8000-0000000000b1'$$, 'salir del comercio no choca con sus pedidos');
select is((select count(*)::int from public.payment_request where id = '00000000-0000-4000-8000-0000000000e1'), 1,
  'el pedido sigue después de salir del comercio');

-- ===== eventos solo se agregan
select throws_ok($$update public.payment_event set reason = 'x'$$, 'P0001', 'payment_event_append_only',
  'un evento no se edita');
select throws_ok($$delete from public.payment_event$$, 'P0001', 'payment_event_append_only',
  'un evento no se borra');

-- ===== pagos de Gumi
insert into public.payment (id, business_id, list_price_ars, promo_code, promo_discount_ars,
                            annual_discount_ars, amount_ars, mp_payment_id, paid_at)
values ('00000000-0000-4000-8000-0000000000f1', :biz::uuid, 10000, 'AMIGA', 1000, 500, 8500, 'mp-1',
        '2027-03-15 12:00-03');
select is((select retain_until from public.payment where id = '00000000-0000-4000-8000-0000000000f1'),
  date '2037-12-31', 'un pago de marzo de 2027 se guarda hasta el 31/12/2037');
select throws_ok($$insert into public.payment (business_id, list_price_ars, amount_ars)
  values ('00000000-0000-4000-8000-000000000001', 10000, 9000)$$, '23514', null,
  'el monto final tiene que cerrar con los descuentos');
select throws_ok($$update public.payment set amount_ars = 1, list_price_ars = 1, promo_discount_ars = 0,
  annual_discount_ars = 0 where id = '00000000-0000-4000-8000-0000000000f1'$$, 'P0001', 'payment_immutable',
  'los montos de un pago no se cambian');
select throws_ok($$delete from public.payment$$, 'P0001', 'payment_immutable', 'un pago no se borra');

insert into public.payment_event (business_id, payment_id, kind, amount_ars, reason)
values (:biz::uuid, '00000000-0000-4000-8000-0000000000f1', 'refund', 3000, 'pedido del cliente');
select is((select status::text from public.payment where id = '00000000-0000-4000-8000-0000000000f1'),
  'partially_refunded', 'una devolución parcial deja el pago como devuelto parcial');
insert into public.payment_event (business_id, payment_id, kind, amount_ars, reason)
values (:biz::uuid, '00000000-0000-4000-8000-0000000000f1', 'refund', 5500, 'resto');
select is((select status::text from public.payment where id = '00000000-0000-4000-8000-0000000000f1'),
  'refunded', 'devolver todo lo cobrado lo deja devuelto total');
insert into public.payment_event (business_id, payment_id, kind, amount_ars)
values (:biz::uuid, '00000000-0000-4000-8000-0000000000f1', 'chargeback', 8500);
select is((select status::text from public.payment where id = '00000000-0000-4000-8000-0000000000f1'),
  'charged_back', 'un contracargo deja el pago contracargado');

-- ===== permisos
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000b1', 'role', 'authenticated')::text, true);
select is((select count(*)::int from public.payment), 0, 'una alumna no ve los pagos de Gumi');

select * from finish();
rollback;
