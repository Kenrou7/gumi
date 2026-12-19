-- Ubicación del comercio (Kr1GbRRd): coordenadas opcionales, en pareja y en rango; las edita el dueño;
-- si la dirección cambia sin coordenadas nuevas, o se borra, las viejas se descartan.
begin;
select plan(9);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set biz '''00000000-0000-4000-8000-000000000001'''
\set dueno '''00000000-0000-4000-8000-0000000000a1'''

-- El seed ya trae dirección y coordenadas (para probar "Cómo llegar"): se parte de un comercio sin ubicación.
update public.business set address = null, latitude = null, longitude = null where id = :biz;
select is((select latitude from public.business where id = :biz), null, 'un comercio sin ubicación queda sin coordenadas');

select pg_temp.login(:dueno);
select lives_ok($$update public.business set address = 'Av. Corrientes 1234', latitude = -34.60376, longitude = -58.38162 where id = '00000000-0000-4000-8000-000000000001'$$,
  'el dueño guarda dirección y coordenadas');
select is((select longitude from public.business where id = :biz), -58.38162::numeric, 'quedan guardadas');

select lives_ok($$update public.business set name = 'Otro nombre' where id = '00000000-0000-4000-8000-000000000001'$$,
  'cambiar otro dato no toca la ubicación');
select is((select latitude from public.business where id = :biz), -34.60376::numeric, 'las coordenadas siguen');

update public.business set address = 'Av. Santa Fe 900' where id = :biz;
select is((select latitude from public.business where id = :biz), null,
  'cambiar la dirección sin coordenadas nuevas las descarta');

update public.business set address = 'Av. Santa Fe 900', latitude = -34.5951, longitude = -58.3786 where id = :biz;
update public.business set address = null where id = :biz;
select is((select longitude from public.business where id = :biz), null, 'sin dirección no hay ubicación');

select throws_ok($$update public.business set address = 'x', latitude = -34.6 where id = '00000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'latitud sin longitud se rechaza');
select throws_ok($$update public.business set address = 'x', latitude = 95, longitude = 10 where id = '00000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'una latitud fuera de rango se rechaza');

select * from finish();
rollback;
