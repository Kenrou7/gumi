-- Datos de cobro en el resumen de la reserva: los ve cualquier alumna con sesión que todavía no es
-- miembro; no los ve quien no inició sesión ni quien está bloqueado. Usa el seed (comercio 1).
begin;
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(5);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set slug '''estudio-gumi'''

insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values ('00000000-0000-4000-8000-000000000001', 'gumi.estudio', 'Profe Gumi', '5491155551234');

select pg_temp.login('00000000-0000-4000-8000-0000000000ff');
select is((select payment_key from public.get_checkout_payment_info(:slug)),
  'gumi.estudio', 'una alumna que todavía no es miembro ve los datos de cobro');
select is((select count(*)::int from public.get_checkout_payment_info('no-existe')), 0, 'un comercio que no existe no devuelve nada');

reset role;
update public.membership set status = 'blocked'
  where business_id = '00000000-0000-4000-8000-000000000001' and user_id = '00000000-0000-4000-8000-0000000000b1';
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select is((select count(*)::int from public.get_checkout_payment_info(:slug)), 0, 'una alumna bloqueada no los ve');

reset role;
set local role anon;
select throws_ok($$select * from public.get_checkout_payment_info('x')$$, '42501', null, 'sin sesión no se puede llamar');

reset role;
delete from public.payment_info;
select pg_temp.login('00000000-0000-4000-8000-0000000000ff');
select is((select count(*)::int from public.get_checkout_payment_info(:slug)), 0, 'sin datos cargados no devuelve filas');

select * from finish();
rollback;
