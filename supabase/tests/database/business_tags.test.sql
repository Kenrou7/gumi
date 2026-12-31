-- Etiquetas del comercio: RLS (solo el staff las escribe y las lee de la tabla), normalización,
-- tope, filtro de Explorar y catálogo público. Seed: comercio 1 (profe a1, alumna b1), comercio B.
begin;
delete from public.business_tag; -- el seed trae dos de ejemplo; este test parte de cero
select plan(19);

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

-- Filas que borra un delete (un delete no entra dentro de un select).
create function pg_temp.deleted_tags(p_name text) returns bigint language plpgsql as $$
declare n bigint;
begin
  delete from public.business_tag where name = p_name;
  get diagnostics n = row_count;
  return n;
end $$;

\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set owner_b '''00000000-0000-4000-8000-0000000000c1'''
\set biz '''00000000-0000-4000-8000-000000000001'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :owner_b, 'authenticated', 'authenticated', 'dueno-b@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Comercio B', 'comercio-b', :owner_b);

-- ===== el profe administra las etiquetas de su comercio
select pg_temp.login(:teacher::uuid);
select lives_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', '  Cerámica   para  NIÑOS ')$$, 'el profe agrega una etiqueta');
select is((select name from public.business_tag), 'cerámica para niños',
  'se guarda en minúsculas y sin espacios de más');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', 'CERÁMICA para niños')$$, '23505', null,
  'no se repite en el comercio (sin importar mayúsculas ni espacios)');
select lives_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', 'ceramica')$$,
  'con y sin tilde son etiquetas distintas');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', '   ')$$, '23514', null, 'no puede quedar vacía');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', repeat('a', 31))$$, '23514', null,
  'tiene un largo máximo');
select lives_ok($$update public.business_tag set name = ' Torno ' where name = 'ceramica'$$,
  'el profe renombra una etiqueta (así las unifica)');
select is((select count(*) from public.business_tag where name = 'torno'), 1::bigint,
  'el renombrado también se normaliza');

-- ===== tope de 10 por comercio
select lives_ok($$insert into public.business_tag (business_id, name)
  select '00000000-0000-4000-8000-000000000001', 'extra ' || g from generate_series(1, 8) g$$,
  'llega a 10 etiquetas');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', 'una de más')$$, '23514', null,
  'la número 11 se rechaza');

-- ===== la alumna y el otro comercio no ven ni tocan nada de la tabla
select pg_temp.login(:ana::uuid);
select is((select count(*) from public.business_tag), 0::bigint, 'la alumna no lee la tabla');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', 'colada')$$, '42501', null,
  'la alumna no agrega etiquetas');

select pg_temp.login(:owner_b::uuid);
select is((select count(*) from public.business_tag), 0::bigint, 'otro comercio no ve etiquetas ajenas');
select is(pg_temp.deleted_tags('torno'), 0::bigint, 'ni borra etiquetas ajenas');
select throws_ok($$insert into public.business_tag (business_id, name)
  values ('00000000-0000-4000-8000-000000000001', 'colada')$$, '42501', null,
  'ni agrega etiquetas a un comercio ajeno');

-- ===== lectura pública: página del comercio, filtro y catálogo
select pg_temp.logout();
set local role anon;
select is((select tags from public.get_public_business('estudio-gumi')),
  (select array_agg(n order by n) from (
     select 'cerámica para niños' n union all select 'torno' union all
     select 'extra 1' union all select 'extra 2' union all select 'extra 3' union all
     select 'extra 4' union all select 'extra 5' union all select 'extra 6' union all
     select 'extra 7' union all select 'extra 8') x),
  'la página pública trae las etiquetas ordenadas');
select is((select count(*) from public.list_public_businesses(null, 20, 0, 'TORNO ')), 1::bigint,
  'filtrar por una etiqueta (normalizada) trae el comercio que la tiene');
select is((select count(*) from public.list_public_businesses(null, 20, 0, 'inexistente')), 0::bigint,
  'filtrar por una etiqueta que nadie tiene no trae nada');
select ok((select count(*) from public.list_business_tags()) between 1 and 30,
  'el catálogo público lista las etiquetas en uso');

select * from finish();
rollback;
