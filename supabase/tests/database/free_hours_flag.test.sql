-- Interruptor "free_hours" (Horas libres): apagado, ni se crea un comercio ni se cambia a horas
-- libres; prendido, todo funciona; volver a horarios fijos siempre se puede; un interruptor que falta
-- cuenta como apagado. Seed: comercio 1, profe a1.
begin;
select plan(13);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''

insert into auth.users (instance_id, id, aud, role, email)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000f1', 'authenticated', 'authenticated', 'dueno-flag@gumi.test');
insert into public.profile (user_id, full_name) values ('00000000-0000-4000-8000-0000000000f1', 'Dani Dueño');

-- ===== apagado
update public.app_setting set int_value = 0 where key = 'feature_free_hours';
set local role anon;
select is(public.is_feature_enabled('free_hours'), false, 'apagado: se lee como apagado, también sin sesión');
reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000f1');
select throws_ok($$select public.create_business('Libre', 'libre-flag', null, null, null, true, null, null, 'free')$$,
  'P0001', 'free_hours_disabled', 'apagado: no se crea un comercio en horas libres');
select lives_ok($$select public.create_business('Fijo', 'fijo-flag', null, null, null, true, null, null, 'fixed')$$,
  'apagado: sí se crea en horarios fijos');
reset role;
select pg_temp.login(:teacher);
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'free')$$,
  'P0001', 'free_hours_disabled', 'apagado: no se cambia a horas libres');
reset role;

-- Un comercio que ya está en horas libres vuelve a fijos aunque esté apagado.
update public.business set booking_mode = 'free' where id = :biz;
select pg_temp.login(:teacher);
select lives_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'fixed')$$,
  'apagado: volver a horarios fijos se puede');
select is((select booking_mode from public.business where id = :biz), 'fixed', 'apagado: queda en horarios fijos');
reset role;

-- ===== falta el interruptor
delete from public.app_setting where key = 'feature_free_hours';
select is(public.is_feature_enabled('free_hours'), false, 'sin fila: cuenta como apagado');
select is(public.is_feature_enabled('no_existe'), false, 'un interruptor desconocido está apagado');

-- ===== prendido
insert into public.app_setting (key, int_value) values ('feature_free_hours', 1);
select is(public.is_feature_enabled('free_hours'), true, 'prendido: se lee como prendido');
select pg_temp.login('00000000-0000-4000-8000-0000000000f1');
select throws_ok($$select public.create_business('Otro', 'otro-flag', null, null, null, true, null, null, 'free')$$,
  'P0001', 'business already exists', 'prendido: la validación del formato pasa (falla recién por el comercio ya creado)');
reset role;
select pg_temp.login(:teacher);
select throws_ok($$select * from public.set_booking_mode('00000000-0000-4000-8000-000000000001', 'free')$$,
  'P0001', 'needs_window', 'prendido: se pasa a pedir lo que falta, no se rechaza por el interruptor');
reset role;

-- ===== el cliente no escribe el interruptor
select pg_temp.login(:teacher);
select throws_ok($$update public.app_setting set int_value = 1$$, '42501', null, 'el cliente no puede prenderlo');
reset role;
select is((select int_value from public.app_setting where key = 'feature_free_hours'), 1, 'sigue como estaba');

select * from finish();
rollback;
