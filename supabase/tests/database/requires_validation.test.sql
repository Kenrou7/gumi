-- "El profe valida cada reserva": con la opción activa, reservar con crédito queda pendiente y no
-- descuenta; el profe la confirma (validate_booking) y recién ahí se descuenta. Apagada, nada cambia.
begin;
select plan(15);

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
  ('00000000-0000-4000-8000-0000000000f2', :biz, :instr, 'Otra', now() + interval '4 days', now() + interval '4 days 1 hour', 5),
  ('00000000-0000-4000-8000-0000000000f3', :biz, :instr, 'Inminente', now() + interval '1 hour', now() + interval '2 hours', 5);

select is((select requires_validation from public.business where id = :biz), false, 'por defecto no se valida');

-- Apagada: confirma directo con crédito.
select pg_temp.login(:ana);
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f2')), 'confirmed'::public.booking_status,
  'sin la opción, con crédito queda confirmada');

-- Encendida por el profe.
select pg_temp.login(:teacher);
update public.business set requires_validation = true where id = :biz;
select is((select requires_validation from public.business where id = :biz), true, 'el profe puede activar la opción');
select pg_temp.login(:ana);
update public.business set requires_validation = false where id = :biz;
reset role;
select is((select requires_validation from public.business where id = :biz), true, 'una alumna no puede cambiarla');

-- Con la opción: pendiente y sin descuento.
select pg_temp.login(:ana);
select is((select status from public.book_session('00000000-0000-4000-8000-0000000000f1')), 'pending'::public.booking_status,
  'con la opción, con crédito queda pendiente');
select is((select count(*)::int from public.credit_ledger where reason = 'booking' and user_id = :ana), 1,
  'la pendiente no descuenta (solo la reserva anterior)');
select throws_ok($$select * from public.book_session('00000000-0000-4000-8000-0000000000f3')$$, 'P0001', 'validation_too_late',
  'a menos de 2 h no se puede reservar a validar');

-- El profe la ve y la valida.
select pg_temp.login(:teacher);
select is((select count(*)::int from public.get_pending_requests(:biz) where user_id = :ana), 1, 'aparece en Solicitudes');
select lives_ok($$select public.validate_booking((select id from public.booking where user_id = '00000000-0000-4000-8000-0000000000b1'
  and session_id = '00000000-0000-4000-8000-0000000000f1'))$$, 'el profe la valida');
select is((select status from public.booking where user_id = :ana and session_id = '00000000-0000-4000-8000-0000000000f1'),
  'confirmed'::public.booking_status, 'queda confirmada');
select is((select count(*)::int from public.credit_ledger where reason = 'booking' and user_id = :ana), 2, 'ahora sí descuenta 1');
select throws_ok($$select public.validate_booking((select id from public.booking where user_id = '00000000-0000-4000-8000-0000000000b1'
  and session_id = '00000000-0000-4000-8000-0000000000f1'))$$, 'P0001', 'not_pending', 'no se valida dos veces');

-- Por el pedido de varias clases (el checkout) pasa lo mismo.
reset role;
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity) values
  ('00000000-0000-4000-8000-0000000000f4', :biz, :instr, 'Checkout', now() + interval '5 days', now() + interval '5 days 1 hour', 5);
select pg_temp.login(:ana);
select is((select pending_count from public.create_payment_request(array['00000000-0000-4000-8000-0000000000f4']::uuid[])), 1,
  'el checkout con créditos deja la reserva pendiente');
select is((select count(*)::int from public.credit_ledger where reason = 'booking' and user_id = :ana), 2,
  'y no descuenta hasta que el profe la valide');

-- Una alumna no valida.
select pg_temp.login(:ana);
select throws_ok($$select public.validate_booking((select id from public.booking where user_id = '00000000-0000-4000-8000-0000000000b1'
  and session_id = '00000000-0000-4000-8000-0000000000f1'))$$, '42501', null, 'una alumna no puede validar');

select * from finish();
rollback;
