-- Guardas de seguridad sobre el catálogo: fallan si una migración futura deja algo abierto.
begin;
select plan(5);

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  0, 'toda tabla de public tiene RLS activado');

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
     and has_table_privilege('anon', c.oid, 'select,insert,update,delete')),
  0, 'anon no tiene permisos directos sobre ninguna tabla');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  0, 'toda función security definer fija el search_path');

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and has_function_privilege('anon', p.oid, 'execute')
     and p.proname <> 'touch_updated_at'),
  array['get_business_booking_mode_by_slug', 'get_business_vocabulary','get_business_vocabulary_by_slug', 'get_featured_slugs', 'get_public_accepting_clients', 'get_public_business', 'get_public_prices', 'get_public_schedule', 'get_service_free_starts', 'is_feature_enabled', 'list_business_tags', 'list_public_businesses'],
  'anon solo puede ejecutar las funciones públicas');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('generate_class_sessions', 'next_usable_pack', 'assert_staff', 'grant_pack')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, 'los helpers internos no son invocables desde el cliente');

select * from finish();
rollback;
