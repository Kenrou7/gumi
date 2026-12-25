-- Botón de baja (Disp. 954/2025): el pedido queda con número de trámite, solo la service role lo
-- toca, las rutas públicas no se pueden usar como slug, y el borrado completo (anonymize_user + el
-- usuario de auth.users, como hace la Edge Function delete-account) no deja nada de la persona.
begin;
select plan(14);

\set ana '''00000000-0000-4000-8000-0000000000b1'''

-- ===== la tabla
select is((select relrowsecurity from pg_class where oid = 'public.account_deletion_request'::regclass), true,
  'la tabla de pedidos de baja tiene RLS');
select is(has_table_privilege('anon', 'public.account_deletion_request', 'select')
          or has_table_privilege('anon', 'public.account_deletion_request', 'insert'), false,
  'sin sesión no se lee ni se escribe');
select is(has_table_privilege('authenticated', 'public.account_deletion_request', 'select')
          or has_table_privilege('authenticated', 'public.account_deletion_request', 'insert')
          or has_table_privilege('authenticated', 'public.account_deletion_request', 'update'), false,
  'con sesión tampoco (solo la Edge Function)');
select is(has_table_privilege('service_role', 'public.account_deletion_request', 'select, insert, update'), true,
  'la service role registra y cierra el pedido');

insert into public.account_deletion_request (source) values ('baja');
select matches((select ticket from public.account_deletion_request order by id desc limit 1), '^B-[0-9]{6,}$',
  'cada pedido tiene su número de trámite');
select is((select status || '/' || email_sent::text from public.account_deletion_request order by id desc limit 1),
  'pending/false', 'arranca pendiente y sin mail');
select throws_ok($$insert into public.account_deletion_request (source) values ('otro')$$, '23514', null,
  'solo perfil, baja o arrepentimiento');
select is((select count(*)::int from information_schema.columns
           where table_schema = 'public' and table_name = 'account_deletion_request'
             and column_name in ('user_id', 'email', 'full_name', 'phone')), 0,
  'no guarda quién era: ni id ni mail');

-- ===== rutas públicas
select is(public.is_reserved_slug('baja') and public.is_reserved_slug('arrepentimiento'), true,
  '/baja y /arrepentimiento no se pueden usar como link de comercio');
select is(public.is_reserved_slug('comercio') and public.is_reserved_slug('profe'), true,
  '/comercio (pantallas del comercio) y /profe (redirección vieja) no se pueden usar como link');

-- ===== el borrado completo no deja nada de Ana
insert into public.profile (user_id, full_name, phone) values (:ana, 'Ana Alumna', '+54 9 11 5555-1234')
on conflict (user_id) do update set full_name = excluded.full_name, phone = excluded.phone;
select is(public.anonymize_user(:ana) >= 0, true, 'se anonimiza');
select lives_ok(format('delete from auth.users where id = %L', :ana),
  'y después se puede borrar su usuario (nada lo traba)');

-- Toda columna de public que apunta a auth.users, recorrida por catálogo: una tabla nueva queda cubierta sola.
create function pg_temp.rows_pointing_to(p_user uuid) returns text[] language plpgsql as $$
declare r record; n bigint; out text[] := '{}';
begin
  for r in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass
      and c.connamespace = 'public'::regnamespace
  loop
    execute format('select count(*) from %s where %I = %L', r.tbl, r.col, p_user) into n;
    if n > 0 then out := out || (r.tbl || '.' || r.col); end if;
  end loop;
  return out;
end $$;
select is(pg_temp.rows_pointing_to(:ana), '{}'::text[], 'ninguna fila de la base apunta a su usuario');
select is((select count(*)::int from public.profile where full_name = 'Ana Alumna' or phone = '+54 9 11 5555-1234')
          + (select count(*)::int from public.membership where full_name = 'Ana Alumna'), 0,
  'ni quedan su nombre o su teléfono');

select * from finish();
rollback;
