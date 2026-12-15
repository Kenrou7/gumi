-- Lado alumno: get_my_businesses lista todos los comercios donde la cuenta es alumna (no solo el
-- último) y nunca uno propio, aunque haya una membresía vieja en un comercio donde es staff.
begin;
select plan(5);

create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set biz2 '''00000000-0000-4000-8000-000000000002'''

-- Beto es dueño de un segundo comercio (y alumno del primero, por el seed); Ana se suma después.
insert into public.business (id, name, slug, owner_id) values (:biz2, 'Taller Beto', 'taller-beto', :beto);
insert into public.membership (business_id, user_id, full_name) values (:biz2, :ana, 'Ana Alumna');

select pg_temp.login(:ana);
select is((select count(*)::int from public.get_my_businesses()), 2, 'Ana ve los dos comercios donde es alumna');
select is((select array_agg(slug order by slug) from public.get_my_businesses()),
  array['estudio-gumi', 'taller-beto'], 'con sus slugs');

select pg_temp.login(:beto);
select is((select array_agg(slug) from public.get_my_businesses()), array['estudio-gumi'],
  'Beto ve solo el comercio donde es alumno, no el suyo');

-- Membresía vieja en un comercio propio (anterior al trigger): igual no se ofrece.
reset role;
alter table public.membership disable trigger membership_not_staff;
insert into public.membership (business_id, user_id, full_name) values (:biz2, :beto, 'Beto Alumno');
alter table public.membership enable trigger membership_not_staff;
select pg_temp.login(:beto);
select is((select count(*)::int from public.get_my_businesses()), 1, 'la membresía en su propio comercio no figura');

select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
select is((select count(*)::int from public.get_my_businesses()), 0, 'la profe del comercio no ve el suyo como alumna');

select * from finish();
rollback;
