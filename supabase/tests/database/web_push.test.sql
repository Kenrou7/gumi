-- Web push (E46VHMVg): cada persona ve y maneja solo sus dispositivos, el lote sale una sola vez,
-- el recordatorio respeta cancelaciones y cambios de horario, y nada de esto lo toca un cliente.
begin;
select plan(24);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

create function pg_temp.logout() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set instr '''00000000-0000-4000-8000-000000000011'''
\set s_soon '''00000000-0000-4000-8000-0000000000f1'''
\set s_far '''00000000-0000-4000-8000-0000000000f2'''
\set s_cancel '''00000000-0000-4000-8000-0000000000f3'''
\set s_move '''00000000-0000-4000-8000-0000000000f4'''
\set s_late '''00000000-0000-4000-8000-0000000000f5'''

insert into public.profile (user_id, full_name) values (:beto, 'Beto Alumno') on conflict (user_id) do nothing;

-- ===== Suscripciones: RPC y RLS
select pg_temp.login(:ana);
select public.save_push_subscription('https://push.example/ana-1', 'p256dh-ana', 'auth-ana');
select is((select count(*)::int from public.push_subscription), 1, 'ana guarda su dispositivo y lo ve');
select public.save_push_subscription('https://push.example/ana-1', 'p256dh-ana-2', 'auth-ana-2');
select is((select count(*)::int from public.push_subscription), 1, 'guardar dos veces el mismo dispositivo no lo duplica');
select throws_ok($$insert into public.push_subscription (user_id, endpoint, p256dh, auth)
  values ('00000000-0000-4000-8000-0000000000b1', 'https://push.example/directo', 'k', 'a')$$,
  '42501', null, 'no se inserta directo desde el cliente');
select throws_ok($$select public.save_push_subscription('corto', 'k', 'a')$$,
  '23514', null, 'un endpoint inválido no entra');
select pg_temp.logout();

select pg_temp.login(:beto);
select is((select count(*)::int from public.push_subscription), 0, 'beto no ve los dispositivos de ana');
select public.save_push_subscription('https://push.example/beto-1', 'p256dh-beto', 'auth-beto');
delete from public.push_subscription where endpoint = 'https://push.example/ana-1';
select pg_temp.logout();
select is((select count(*)::int from public.push_subscription where endpoint = 'https://push.example/ana-1'), 1,
  'beto no puede borrar el dispositivo de ana');

select pg_temp.login(:ana);
delete from public.push_subscription where endpoint = 'https://push.example/ana-1';
select pg_temp.logout();
select is((select count(*)::int from public.push_subscription where user_id = :ana), 0, 'ana borra el suyo (desactivar)');

select throws_ok($$select public.save_push_subscription('https://push.example/x', 'k', 'a')$$,
  '28000', null, 'sin sesión no se guarda');

-- Un navegador compartido: el dispositivo pasa a la cuenta que ingresó último.
select pg_temp.login(:ana);
select public.save_push_subscription('https://push.example/beto-1', 'p256dh-x', 'auth-x');
select pg_temp.logout();
select is((select user_id from public.push_subscription where endpoint = 'https://push.example/beto-1'), :ana::uuid,
  'el mismo navegador cambia de cuenta sin quedar con las dos');
select pg_temp.login(:ana);
delete from public.push_subscription where endpoint = 'https://push.example/beto-1';
select pg_temp.logout();

-- ===== Nadie más que la Edge Function pide el lote
select pg_temp.login(:teacher);
select throws_ok($$select * from public.claim_push_batch()$$, '42501', null, 'un profe no pide el lote');
select throws_ok($$select public.delete_push_subscriptions(array['x'])$$, '42501', null, 'un profe no borra por endpoint');
select throws_ok($$select * from public.push_config$$, '42501', null, 'la configuración del envío no se lee');
select pg_temp.logout();

-- ===== Avisos al instante
insert into public.push_subscription (user_id, endpoint, p256dh, auth)
values (:ana, 'https://push.example/ana-phone', 'k1', 'a1'), (:ana, 'https://push.example/ana-pc', 'k2', 'a2'),
       (:beto, 'https://push.example/beto-phone', 'k3', 'a3');
update public.notification set push_sent_at = now();

insert into public.notification (user_id, business_id, kind) values (:ana, :biz, 'credits_granted');
select is(public.push_has_pending(), true, 'un aviso nuevo de alguien con dispositivos está pendiente');

set local role service_role;
create temp table batch1 as select * from public.claim_push_batch();
reset role;
select is((select count(*)::int from batch1 where kind = 'credits_granted'), 2, 'el aviso sale a cada dispositivo de ana');
select is((select count(*)::int from batch1 where endpoint = 'https://push.example/beto-phone'), 0, 'y a ningún dispositivo ajeno');

set local role service_role;
select is((select count(*)::int from public.claim_push_batch()), 0, 'un aviso se manda una sola vez');
reset role;

-- Un aviso ya leído no se manda.
insert into public.notification (user_id, business_id, kind, read_at) values (:ana, :biz, 'credits_granted', now());
set local role service_role;
select is((select count(*)::int from public.claim_push_batch()), 0, 'un aviso ya leído no se manda');
reset role;

-- ===== Recordatorio 30 minutos antes
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  (:s_soon,   :biz, :instr, 'Alfarería', now() + interval '20 minutes', now() + interval '80 minutes', 5),
  (:s_far,    :biz, :instr, 'Lejana',    now() + interval '3 hours',    now() + interval '4 hours', 5),
  (:s_cancel, :biz, :instr, 'Cancelada', now() + interval '25 minutes', now() + interval '85 minutes', 5),
  (:s_move,   :biz, :instr, 'Movida',    now() + interval '25 minutes', now() + interval '85 minutes', 5),
  (:s_late,   :biz, :instr, 'Tarde',     now() + interval '20 minutes', now() + interval '80 minutes', 5);
insert into public.booking (business_id, session_id, user_id, status, created_at) values
  (:biz, :s_soon,   :ana, 'confirmed', now() - interval '2 days'),
  (:biz, :s_far,    :ana, 'confirmed', now() - interval '2 days'),
  (:biz, :s_cancel, :ana, 'confirmed', now() - interval '2 days'),
  (:biz, :s_move,   :ana, 'confirmed', now() - interval '2 days'),
  (:biz, :s_late,   :ana, 'confirmed', now() - interval '5 minutes');
update public.booking set status = 'cancelled' where session_id = :s_cancel;
update public.notification set push_sent_at = now();

set local role service_role;
create temp table batch2 as select * from public.claim_push_batch();
reset role;
select is((select count(*)::int from batch2 where kind = 'class_reminder' and session_title = 'Alfarería'), 2,
  'recordatorio de la clase que empieza en menos de 30 minutos, a cada dispositivo');
select is((select count(*)::int from batch2 where session_title in ('Lejana', 'Cancelada')), 0,
  'ni la clase lejana ni la reserva cancelada');
select is((select count(*)::int from batch2 where session_title = 'Tarde'), 0,
  'una reserva hecha con menos de 30 minutos de margen no recuerda');

set local role service_role;
select is((select count(*)::int from public.claim_push_batch() where kind = 'class_reminder'), 0,
  'el recordatorio llega una sola vez');
reset role;

-- Si se mueve, avisa con el horario nuevo (otra vez, una sola).
update public.class_session set starts_at = now() + interval '28 minutes', ends_at = now() + interval '88 minutes'
where id = :s_move;
set local role service_role;
create temp table batch3 as select * from public.claim_push_batch();
select is((select count(*)::int from batch3 where kind = 'class_reminder' and session_title = 'Movida'), 2,
  'con el horario distinto al ya avisado, vuelve a avisar');
select is((select count(*)::int from public.claim_push_batch() where kind = 'class_reminder'), 0,
  'y con el horario nuevo también una sola vez');
select is(public.delete_push_subscriptions(array['https://push.example/ana-pc']), 1, 'la función borra una suscripción vencida');
reset role;

select * from finish();
rollback;
