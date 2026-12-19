-- Cómo te pagan: solo el profe escribe; el alumno miembro lee por RPC; un extraño no ve nada.
-- Usa el seed (comercio 1; profe a1, alumna b1). El extraño es un usuario sin membresía.
begin;
-- El seed deja el comercio listo para reservar; este test parte sin precios ni datos de cobro.
delete from public.price_option;
delete from public.payment_info;
select plan(12);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''

select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.payment_info (business_id, payment_key, holder_name, whatsapp, instructions)
  values ('00000000-0000-4000-8000-000000000001', 'estudio.gumi', 'Ana Profe', '5491155551234', 'Poné tu nombre')$$,
  'el profe carga los datos');
select lives_ok($$insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
  values ('00000000-0000-4000-8000-000000000001', 'otro.alias', 'Ana Profe', '5491155551234')
  on conflict (business_id) do update set business_id = excluded.business_id,
    payment_key = excluded.payment_key, updated_at = now()$$, 'el upsert de la app pisa los datos');
select throws_ok($$update public.payment_info set payment_key = 'abc'$$, '23514', null, 'alias muy corto');
select throws_ok($$update public.payment_info set payment_key = '123456789012345678901'$$, '23514', null, 'CBU de 21 dígitos');
select lives_ok($$update public.payment_info set payment_key = '0170099220000067797370'$$, 'CBU de 22 dígitos');
select throws_ok($$update public.payment_info set whatsapp = '1155551234'$$, '23514', null, 'celular sin formato internacional');
select is((select count(*)::int from public.payment_info), 1, 'el profe lo lee');

select pg_temp.login(:ana::uuid);
select is((select count(*)::int from public.payment_info), 0, 'la alumna no lee la tabla directo');
select is((select whatsapp from public.get_payment_info(:biz::uuid)), '5491155551234', 'la alumna miembro lo lee por RPC');
select throws_ok($$insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
  values ('00000000-0000-4000-8000-000000000001', 'otro.alias', 'X', '5491155551234')$$, null, null, 'la alumna no escribe');

select pg_temp.login('00000000-0000-4000-8000-0000000000ff');
select is((select count(*)::int from public.get_payment_info(:biz::uuid)), 0, 'un extraño no lo ve por RPC');

reset role;
select is((select count(*)::int from public.payment_info), 1, 'sigue guardado');

select * from finish();
rollback;
