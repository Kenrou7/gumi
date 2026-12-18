-- Reservas solo con precios y datos de cobro cargados: un comercio "listo" tiene un precio activo
-- y alias/CBU. Sin eso no sale en Explorar, su página no muestra clases y book_session rechaza,
-- salvo para quien ya tiene créditos. Usa el seed (profe a1; Ana con créditos, Beto sin).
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
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''

insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f1', :biz, :instr, 'Lejos', now() + interval '3 days', now() + interval '3 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Otra', now() + interval '4 days', now() + interval '4 days 1 hour', 5);

-- ===== el seed está listo
select ok(public.business_booking_ready(:biz), 'el comercio del seed está listo (precio + datos de cobro)');
select pg_temp.login(:beto);
select ok((select count(*) from public.list_public_businesses('estudio')) = 1, 'listo: sale en Explorar');
select ok((select bookings_open from public.get_public_business('estudio-gumi')),
  'listo: la página abre las reservas');
reset role;

-- ===== sin precios activos
update public.price_option set active = false where business_id = :biz;
select ok(not public.business_booking_ready(:biz), 'sin precios activos no está listo');
select pg_temp.login(:beto);
select is((select count(*)::int from public.list_public_businesses('estudio')), 0,
  'sin precios: no sale en Explorar');
select is((select bookings_open from public.get_public_business('estudio-gumi')), false,
  'sin precios: la página avisa que no abrió las reservas');
select is((select count(*)::int from public.get_public_schedule('estudio-gumi')), 0,
  'sin precios: la página pública no devuelve clases');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'P0001', 'business_not_ready', 'sin precios: book_session rechaza a quien no tiene créditos');
reset role;

-- ===== quien ya tiene créditos sigue reservando
select pg_temp.login(:ana);
select ok((select bookings_open from public.get_public_business('estudio-gumi')),
  'con créditos: la página sigue abierta aunque el comercio no esté listo');
select ok((select count(*) from public.get_public_schedule('estudio-gumi')) > 0,
  'con créditos: ve las clases');
select lives_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'con créditos: reserva (confirmada) aunque el comercio no esté listo');
reset role;

-- ===== el profe ve su agenda siempre
select pg_temp.login(:teacher);
select ok((select count(*) from public.get_public_schedule('estudio-gumi')) > 0,
  'el staff ve las clases aunque el comercio no esté listo');
reset role;

-- ===== precios pero sin alias
update public.price_option set active = true where business_id = :biz;
delete from public.payment_info where business_id = :biz;
select ok(not public.business_booking_ready(:biz), 'con precios pero sin alias no está listo');
select pg_temp.login(:beto);
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f2')$$,
  'P0001', 'business_not_ready', 'sin alias: book_session rechaza');
select is((select count(*)::int from public.list_public_businesses('estudio')), 0,
  'sin alias: no sale en Explorar');
reset role;

-- ===== listo otra vez
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values (:biz, 'gumi.estudio', 'Profe Gumi', '5491155551234');
select pg_temp.login(:beto);
select is((select status::text from public.book_session('00000000-0000-4000-8000-0000000000f2')),
  'pending', 'listo: Beto sin créditos reserva (queda pendiente de pago)');
reset role;

select * from finish();
rollback;
