-- Precios del comercio: RLS (solo el profe escribe), validaciones y reorden de packs.
-- Usa el seed (comercio 1, slug estudio-gumi; el profe a1 y la alumna b1).
begin;
-- Los packs de este test superan el tope del plan Gratis: los planes se prueban en plans_and_limits.test.sql.
update public.app_setting set int_value = 0 where key = 'feature_plans';
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(23);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''

-- ===== el profe carga precios
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.price_option (business_id, kind, quantity, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'single', 1, 30000)$$, 'el profe carga la clase suelta');
select lives_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 2, 59000, 30),
         ('00000000-0000-4000-8000-000000000001', 'pack', 4, 110000, 45)$$, 'el profe carga packs');
select is((select array_agg(quantity order by position) from public.price_option where kind = 'pack'),
  array[2, 4], 'los packs nuevos van al final');

-- ===== validaciones
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'single', 1, 25000)$$, '23505', null, 'una sola clase suelta');
select lives_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days, name, conditions)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 4, 90000, 30, 'Promo verano', 'Válido de lunes a viernes')$$,
  'puede haber dos packs con la misma cantidad');
select is((select name from public.price_option where quantity = 2 and kind = 'pack'), 'Pack de 2',
  'sin nombre, el pack lleva el nombre por defecto');
select is((select name from public.price_option where kind = 'single'), 'Clase suelta', 'la suelta se llama Clase suelta');
select is((select array_agg(is_special order by name) from public.price_option where quantity = 4),
  array[false, true], 'con condiciones es especial; sin condiciones, común');
select throws_ok($$update public.price_option set name = '   ' where quantity = 2$$, '23514', null, 'el nombre es obligatorio');
select throws_ok($$update public.price_option set name = repeat('a', 41) where quantity = 2$$, '23514', null, 'el nombre tiene hasta 40 caracteres');
select throws_ok($$update public.price_option set conditions = repeat('a', 201) where quantity = 2$$, '23514', null, 'las condiciones tienen hasta 200 caracteres');
select lives_ok($$update public.price_option set conditions = repeat('a', 200), name = repeat('b', 40) where quantity = 2$$, 'los límites exactos se aceptan');
update public.price_option set conditions = null, name = 'Pack de 2' where quantity = 2;
-- El profe no borra ofertas (solo las desactiva): la de prueba se saca con el rol dueño de la tabla.
reset role;
delete from public.price_option where name = 'Promo verano';
select pg_temp.login(:teacher::uuid);
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 1, 90000, 30)$$, '23514', null, 'un pack tiene al menos 2 clases');
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 8, 0, 30)$$, '23514', null, 'el precio es mayor a 0');
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 8, 200000)$$, '23514', null, 'el pack necesita vencimiento');

-- ===== reordenar
select lives_ok($$select public.reorder_price_options('00000000-0000-4000-8000-000000000001',
  (select array_agg(id order by quantity desc) from public.price_option where kind = 'pack'))$$, 'reordena los packs');
select is((select array_agg(quantity order by position) from public.price_option where kind = 'pack'),
  array[4, 2], 'queda en el orden nuevo');
select throws_ok($$select public.reorder_price_options('00000000-0000-4000-8000-000000000001',
  (select (array_agg(id))[1:1] from public.price_option where kind = 'pack'))$$, 'P0001', null,
  'un orden incompleto se rechaza');

-- ===== lo que ve cada uno
reset role;
set local role anon;
select is((select count(*)::int from public.get_public_prices('estudio-gumi')), 3,
  'sin login se ven los precios activos por slug');
select is((select kind::text from public.get_public_prices('estudio-gumi') limit 1), 'single',
  'la clase suelta va primero');
reset role;
update public.price_option set active = false where quantity = 4;
set local role anon;
select is((select count(*)::int from public.get_public_prices('estudio-gumi')), 2,
  'los desactivados no se muestran');
reset role;

select pg_temp.login(:ana::uuid);
select is((select count(*)::int from public.price_option), 0, 'una alumna no lee la tabla directo');
select throws_ok($$insert into public.price_option (business_id, kind, quantity, price_ars, validity_days)
  values ('00000000-0000-4000-8000-000000000001', 'pack', 8, 200000, 30)$$, '42501', null,
  'una alumna no carga precios');

select * from finish();
rollback;
