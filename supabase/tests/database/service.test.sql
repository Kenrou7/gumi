-- Servicios del comercio: RLS (solo el staff los ve y escribe), validaciones y reglas de horarios.
-- Usa el seed (comercio 1; profe a1, alumna b1) y un comercio B con su dueño.
begin;
delete from public.service; -- el seed trae dos de ejemplo; este test parte de cero
select plan(21);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Filas que borra un delete (un delete no entra dentro de un select).
create function pg_temp.deleted_services(p_name text) returns bigint language plpgsql as $$
declare n bigint;
begin
  delete from public.service where p_name is null or name = p_name;
  get diagnostics n = row_count;
  return n;
end $$;

\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set owner_b '''00000000-0000-4000-8000-0000000000c1'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :owner_b, 'authenticated', 'authenticated', 'dueno-b@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Comercio B', 'comercio-b', :owner_b);

-- ===== el profe administra los servicios de su comercio
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'Alfarería inicial', 90, 55000),
         ('00000000-0000-4000-8000-000000000001', 'Torno de alfarería', 60, 65000)$$, 'el profe carga servicios');
select is((select array_agg(name order by position) from public.service), array['Alfarería inicial', 'Torno de alfarería'],
  'los servicios nuevos van al final');
select is((select active from public.service where name = 'Alfarería inicial'), true, 'nace activo');
select lives_ok($$update public.service set price_ars = 60000, duration_minutes = 75, active = false
  where name = 'Alfarería inicial'$$, 'el profe edita precio, duración y estado');
select is((select price_ars from public.service where name = 'Alfarería inicial'), 60000, 'el cambio quedó');
select throws_ok($$update public.service set business_id = '00000000-0000-4000-8000-000000000002'
  where name = 'Alfarería inicial'$$, '42501', null, 'no se puede pasar un servicio a otro comercio');

-- ===== validaciones
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'ALFARERÍA INICIAL', 30, 1000)$$, '23505', null,
  'el nombre no se repite en el comercio (sin importar mayúsculas)');
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', '  ', 30, 1000)$$, '23514', null, 'el nombre es obligatorio');
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'Corte', 0, 1000)$$, '23514', null, 'la duración es positiva');
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'Corte', 37, 1000)$$, '23514', null, 'la duración va de a 5 minutos');
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'Corte', 30, 0)$$, '23514', null, 'el precio es positivo');

-- ===== reglas de horarios del comercio
select lives_ok($$update public.business set prep_minutes = 0
  where id = '00000000-0000-4000-8000-000000000001'$$, 'el profe configura la preparación');
select throws_ok($$update public.business set prep_minutes = 12
  where id = '00000000-0000-4000-8000-000000000001'$$, '23514', null, 'la preparación va de a 5 minutos');
select throws_ok($$update public.business set prep_minutes = 125
  where id = '00000000-0000-4000-8000-000000000001'$$, '23514', null, 'la preparación no pasa de 120');
select hasnt_column('public', 'business', 'slot_step_minutes', 'no queda el paso de horarios');
select throws_ok($$update public.business set prep_minutes = -5
  where id = '00000000-0000-4000-8000-000000000001'$$, '23514', null, 'la preparación no es negativa');

-- ===== la alumna y el otro comercio no ven ni tocan nada
select pg_temp.login(:ana::uuid);
select is((select count(*) from public.service), 0::bigint, 'la alumna no ve servicios');
select throws_ok($$insert into public.service (business_id, name, duration_minutes, price_ars)
  values ('00000000-0000-4000-8000-000000000001', 'Colado', 30, 1000)$$, '42501', null, 'la alumna no crea servicios');

select pg_temp.login(:owner_b::uuid);
select is((select count(*) from public.service), 0::bigint, 'el dueño de otro comercio no ve servicios ajenos');
select is(pg_temp.deleted_services(null), 0::bigint,
  'ni borra servicios ajenos');

select pg_temp.login(:teacher::uuid);
select is(pg_temp.deleted_services('Torno de alfarería'), 1::bigint, 'el profe borra un servicio propio');

select * from finish();
rollback;
