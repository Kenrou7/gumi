-- Pausar el comercio (NDvm8Cwg): solo el dueño; cancela las reservas futuras con reintegro,
-- bloquea reservas nuevas, lo saca de Explorar y de la página pública, y libera al profe para
-- desactivar o eliminar su cuenta. Reactivar lo deja como estaba.
begin;
select plan(26);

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
\set s1 '''00000000-0000-4000-8000-0000000000f1'''

insert into public.profile (user_id, full_name) values (:ana, 'Ana'), (:beto, 'Beto'), (:teacher, 'Profe');
insert into public.legal_acceptance (user_id, kind, version)
  select p.user_id, c.kind, c.version from public.profile p cross join public.legal_current_version c
  on conflict do nothing;
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s1, :biz, :instr, 'Futura', now() + interval '3 days', now() + interval '3 days 1 hour', 5);

select pg_temp.login(:ana);
select * from public.book_session(:s1);
select is((select credits from public.get_my_businesses()), 3, 'antes: la reserva costó un crédito');

-- ===== quién puede
select throws_ok($$select public.set_business_paused('00000000-0000-4000-8000-000000000001', true)$$,
  '42501', 'forbidden', 'una alumna no pausa el comercio');
select throws_ok($$update public.business set paused_at = now()$$, '42501', null,
  'el update directo no toca paused_at');
select pg_temp.login(:teacher);
select throws_ok($$select public.deactivate_my_account()$$, 'P0001', 'teacher_has_business',
  'con el comercio activo el profe no se desactiva');

-- ===== pausar
select is(public.set_business_paused(:biz, true), 1, 'pausar cancela la reserva futura');
select is(public.set_business_paused(:biz, true), 0, 'pausar de nuevo no hace nada');
select is((select count(*)::int from public.list_public_businesses() where slug = 'estudio-gumi'), 0,
  'Explorar no lo lista');
select is((select count(*)::int from public.get_public_business('estudio-gumi')), 1,
  'el staff sigue viendo su página');
select pg_temp.login(:beto);
select is((select is_paused from public.get_public_business('estudio-gumi')), true,
  'los demás ven que está pausado');
select is((select name is null and address is null and contact_phone is null
    and description is null and logo_path is null and not is_staff
  from public.get_public_business('estudio-gumi')), true,
  'y no ven ningún otro dato del comercio');
select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_businesses()), 0, 'Mis comercios no lo lista');
select is((select count(*)::int from public.get_my_notifications()), 0, 'ni sus avisos');
select is(public.get_unread_notification_count(), 0, 'ni los cuenta como sin leer');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f1')$$,
  'P0001', 'business_paused', 'no se reserva en un comercio pausado');

-- ===== reactivar: vuelve con los mismos créditos
select pg_temp.login(:teacher);
select is(public.set_business_paused(:biz, false), 0, 'el profe reactiva');
select pg_temp.login(:ana);
select is((select credits from public.get_my_businesses()), 4, 'vuelve a Mis comercios con los créditos completos');
select is((select upcoming_bookings from public.get_my_businesses()), 0, 'sin reservas futuras');
select ok((select count(*) from public.get_my_notifications()) > 0, 'y vuelven sus avisos');
select pg_temp.login(:teacher);
select is(public.set_business_paused(:biz, true), 0, 'se pausa de nuevo');

-- ===== el profe ya puede irse
select pg_temp.login(:teacher);
select lives_ok($$select public.deactivate_my_account()$$, 'pausado, el profe se desactiva');
select lives_ok($$select public.reactivate_my_account()$$, 'y se reactiva');
-- ===== reactivar y volver a pausar
select is(public.set_business_paused(:biz, false), 0, 'reactivar el comercio');
select is((select count(*)::int from public.list_public_businesses() where slug = 'estudio-gumi'), 0,
  'el staff nunca lo ve en Explorar (es el suyo)');
select public.set_business_paused(:biz, true);
reset role;
select lives_ok($$select public.anonymize_user('00000000-0000-4000-8000-0000000000a1')$$,
  'pausado, el profe se elimina');
select is((select count(*)::int from public.business b where b.id = '00000000-0000-4000-8000-000000000001'
    and b.owner_id <> '00000000-0000-4000-8000-0000000000a1' and b.paused_at is not null), 1,
  'el comercio queda archivado, pausado y a nombre de un fantasma');

-- ===== reactivar (con el dueño original: otro comercio de prueba no hace falta, se prueba el RPC)
select is((select count(*)::int from public.list_public_businesses() where slug = 'estudio-gumi'), 0,
  'sigue fuera de Explorar mientras está pausado');

select * from finish();
rollback;
