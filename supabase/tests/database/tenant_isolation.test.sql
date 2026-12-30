-- Aislamiento de datos entre comercios y usuarios, por catálogo: recorre las tablas y funciones
-- de `public` sin lista a mano, así lo que se agregue después queda cubierto solo (o hace fallar
-- el test hasta que se lo clasifique en las listas explícitas de abajo).
--   npx supabase test db
begin;
select plan(32);

-- ===== Datos: comercio A (seed: dueño a1, alumnos Ana b1 y Beto b2), comercio B y un extraño.
insert into auth.users (instance_id, id, aud, role, email)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000c1', 'authenticated', 'authenticated', 'dueno-b@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000c2', 'authenticated', 'authenticated', 'alumno-b@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000d1', 'authenticated', 'authenticated', 'extrano@gumi.test');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Comercio B', 'comercio-b', '00000000-0000-4000-8000-0000000000c1');
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c1', 'Profe B');
insert into public.membership (business_id, user_id, full_name)
values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000c2', 'Alumno B');

-- Reserva pendiente de Beto en A, con todo lo que cuelga de ella.
insert into public.booking (id, business_id, session_id, user_id, status)
select '00000000-0000-4000-8000-000000000041', business_id, id, '00000000-0000-4000-8000-0000000000b2', 'pending'
from public.class_session where business_id = '00000000-0000-4000-8000-000000000001' order by starts_at limit 1;
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
values ('00000000-0000-4000-8000-000000000051', '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-0000000000b2', 4, now() + interval '30 days', '00000000-0000-4000-8000-0000000000a1');
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2',
        '00000000-0000-4000-8000-000000000051', 4, 'pack_load', '00000000-0000-4000-8000-0000000000a1');
-- Con la reserva pendiente ya creada (el seed está listo), se reemplazan precio y datos de cobro
-- del seed por los de este test.
delete from public.price_option;
delete from public.payment_info;
insert into public.price_option (id, business_id, kind, quantity, price_ars)
values ('00000000-0000-4000-8000-000000000061', '00000000-0000-4000-8000-000000000001', 'single', 1, 5000);
insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values ('00000000-0000-4000-8000-000000000001', 'gumi.alias', 'Profe Gumi', '5491122334455');
insert into public.payment_request (id, business_id, user_id, total_ars, lines)
values ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-0000000000b2', 5000, '[]');
insert into public.payment (business_id, list_price_ars, amount_ars)
values ('00000000-0000-4000-8000-000000000001', 5000, 5000);
insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
select business_id, 'pending_booking', id, user_id, session_id from public.booking
where id = '00000000-0000-4000-8000-000000000041';
insert into public.class_session_change (business_id, session_id, previous_starts_at, previous_ends_at,
  previous_capacity, new_starts_at, new_ends_at, new_capacity, changed_by)
select business_id, id, starts_at, ends_at, capacity, starts_at, ends_at, capacity, '00000000-0000-4000-8000-0000000000a1'
from public.class_session where business_id = '00000000-0000-4000-8000-000000000001' limit 1;
-- Un día salteado lejos del horizonte de generación (no saca ninguna clase de las que se usan abajo).
insert into public.class_session_skip (business_id, template_id, day)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000021', current_date + 200);
insert into public.closed_period (id, business_id, from_day, to_day, reason)
values ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000001',
        current_date + 300, current_date + 301, 'Vacaciones');

insert into public.availability_window (business_id, weekday, start_time, end_time)
values ('00000000-0000-4000-8000-000000000001', 5, '08:00', '09:00');
insert into public.service (id, business_id, name, duration_minutes, price_ars)
values ('00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-000000000001', 'Descontracturante', 60, 65000)
on conflict do nothing;
insert into public.service_appointment (business_id, service_id, user_id, starts_at, ends_at, blocked_until)
values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005a1',
        '00000000-0000-4000-8000-0000000000b2', now() + interval '3 days', now() + interval '3 days 1 hour',
        now() + interval '3 days 1 hour 15 minutes');
insert into public.availability_exception (business_id, day, kind)
values ('00000000-0000-4000-8000-000000000001', current_date + 300, 'closed');

select set_config('t.session1', (select id::text from public.class_session
  where business_id = '00000000-0000-4000-8000-000000000001' order by starts_at limit 1), true),
       set_config('t.session2', (select id::text from public.class_session
  where business_id = '00000000-0000-4000-8000-000000000001' order by starts_at offset 1 limit 1), true);

-- ===== Ayudantes (solo viven en esta transacción)
create function pg_temp.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;

-- Tablas de public con business_id, ordenadas.
create function pg_temp.tenant_tables() returns text[] language sql as $$
  select coalesce(array_agg(c.relname::text order by c.relname), '{}')
  from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'business_id' and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
$$;

-- Tablas de A que un usuario logueado ve (con filas del comercio A que no le corresponden).
-- p_own_user: si no es null, también cuenta como fuga ver filas de OTRO usuario (columna user_id).
-- p_shared: tablas que por diseño ven todos los miembros del comercio.
create function pg_temp.visible_tables(p_biz uuid, p_own_user uuid, p_shared text[]) returns text[]
language plpgsql as $$
declare t text; n bigint; leaks text[] := '{}';
begin
  foreach t in array pg_temp.tenant_tables() loop
    if p_own_user is null then
      execute format('select count(*) from public.%I where business_id = %L', t, p_biz) into n;
    elsif t = any(p_shared) then
      continue;
    elsif exists (select 1 from pg_attribute where attrelid = format('public.%I', t)::regclass
                  and attname = 'user_id' and not attisdropped) then
      execute format('select count(*) from public.%I where business_id = %L and user_id <> %L', t, p_biz, p_own_user) into n;
    else
      execute format('select count(*) from public.%I where business_id = %L', t, p_biz) into n;
    end if;
    if n > 0 then leaks := leaks || t; end if;
  end loop;
  return leaks;
end $$;

-- Escrituras sobre filas de A: devuelve las tablas donde algo pasó (filas afectadas o error
-- distinto de "permiso denegado").
--   update: pisa una columna con su mismo valor (usa una con permiso de UPDATE, para que
--           el que decide sea RLS y no la falta de privilegio de columna).
--   delete: borra filas de A.
--   insert: intenta crear una fila de A (solo con business_id: RLS se evalúa antes que los NOT NULL).
create function pg_temp.writable_tables(p_biz uuid, p_op text) returns text[]
language plpgsql as $$
declare t text; col text; n bigint; leaks text[] := '{}';
begin
  foreach t in array pg_temp.tenant_tables() loop
    begin
      if p_op = 'update' then
        select a.attname into col from pg_attribute a
        where a.attrelid = format('public.%I', t)::regclass and a.attnum > 0 and not a.attisdropped
          and has_column_privilege('authenticated', a.attrelid, a.attname, 'update')
        order by a.attnum limit 1;
        if col is null then continue; end if; -- sin UPDATE para nadie: lo cubre el chequeo de privilegios
        execute format('update public.%I set %I = %I where business_id = %L', t, col, col, p_biz);
        get diagnostics n = row_count;
      elsif p_op = 'delete' then
        execute format('delete from public.%I where business_id = %L', t, p_biz);
        get diagnostics n = row_count;
      else
        execute format('insert into public.%I (business_id) values (%L)', t, p_biz);
        n := 1;
      end if;
      if n > 0 then leaks := leaks || t; end if;
    exception
      when insufficient_privilege then null; -- 42501: sin permiso o RLS lo frena
      when others then leaks := leaks || (t || ' [' || sqlstate || ']');
    end;
  end loop;
  return leaks;
end $$;

-- Valor de prueba para cada parámetro de una RPC (apunta siempre a datos del comercio A).
create function pg_temp.probe_arg(p_name text, p_type text) returns text language sql as $$
  select case
    when p_name = 'p_business_id' then quote_literal('00000000-0000-4000-8000-000000000001') || '::uuid'
    -- Ids de clase fijados con set_config antes de loguear: bajo RLS un extraño no podría ni leerlos.
    when p_name = 'p_session_id' then 'current_setting(''t.session1'')::uuid'
    when p_name = 'p_session_ids' then 'array[current_setting(''t.session1'')::uuid, current_setting(''t.session2'')::uuid]'
    when p_name = 'p_booking_id' then quote_literal('00000000-0000-4000-8000-000000000041') || '::uuid'
    when p_name = 'p_request_id' then quote_literal('00000000-0000-4000-8000-000000000071') || '::uuid'
    when p_name = 'p_ids' then format('array[%L]::uuid[]', '00000000-0000-4000-8000-000000000061')
    when p_name = 'p_user_id' then quote_literal('00000000-0000-4000-8000-0000000000b1') || '::uuid'
    when p_name = 'p_period_id' then quote_literal('00000000-0000-4000-8000-0000000000e1') || '::uuid'
    when p_name = 'p_option_id' then quote_literal('00000000-0000-4000-8000-0000000000c1') || '::uuid'
    when p_name = 'p_slug' then quote_literal('estudio-gumi')
    else 'null::' || p_type
  end
$$;

-- Llama una RPC como el usuario actual y devuelve 'ok' o el sqlstate. Si anduvo, deshace todo.
create function pg_temp.probe_rpc(p_oid oid) returns text language plpgsql as $$
declare v_call text;
begin
  select format('select * from public.%I(%s)', p.proname,
           coalesce((select string_agg(pg_temp.probe_arg(n.name, format_type(t.oid, null)), ', ' order by n.ord)
                     from unnest(p.proargnames) with ordinality n(name, ord)
                     join unnest(p.proargtypes::oid[]) with ordinality t(oid, ord) on t.ord = n.ord), ''))
  into v_call from pg_proc p where p.oid = p_oid;
  begin
    execute v_call;
    raise exception 'probe_done' using errcode = 'ZZ001';
  exception when others then
    return case sqlstate when 'ZZ001' then 'ok' else sqlstate end;
  end;
end $$;

-- RPC de uso del alumno o abiertas a miembros por diseño (el resto exige staff). Ver el motivo de cada una.
create function pg_temp.member_rpcs() returns text[] language sql as $$
  select array[
    'book_session',            -- el alumno reserva (suma la membresía solo)
    'cancel_booking',          -- el alumno cancela lo suyo; la RPC valida que sea el dueño de la reserva
    'create_payment_request',  -- el alumno pide pagar sus reservas
    'create_credit_purchase',  -- el alumno compra créditos (se suma como alumno; el staff es rechazado)
    'set_booking_seats',       -- el alumno suma acompañante a lo suyo; la RPC valida que sea el dueño de la reserva
    'ensure_class_sessions',   -- staff o alumno activo del comercio (solo genera la grilla)
    'get_payment_info',        -- devuelve filas solo a miembros activos/staff; si no, vacío (se prueba aparte)
    'get_business_vocabulary', -- palabras del comercio (clase/alumnos…), públicas como la página; sin datos de personas
    'is_business_staff',       -- predicados: devuelven boolean, no datos
    'is_business_member',
    'is_session_instructor'
  ]
$$;

create function pg_temp.id_rpcs() returns table (oid oid, proname name) language sql as $$
  select p.oid, p.proname
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prokind = 'f'
    and has_function_privilege('authenticated', p.oid, 'execute')
    and p.proargnames && array['p_business_id', 'p_session_id', 'p_session_ids', 'p_booking_id', 'p_request_id', 'p_ids', 'p_period_id']
$$;

-- RPC de id que fallaron al llamarlas como el usuario actual (esperado: 42501).
create function pg_temp.rpcs_not_denied() returns text[] language plpgsql as $$
declare r record; res text; out text[] := '{}';
begin
  for r in select * from pg_temp.id_rpcs() where proname <> all (pg_temp.member_rpcs()) loop
    res := pg_temp.probe_rpc(r.oid);
    if res <> '42501' then out := out || (r.proname || ' [' || res || ']'); end if;
  end loop;
  return out;
end $$;

-- ===== 1. Cobertura del catálogo: lo nuevo hay que clasificarlo
-- Tablas sin business_id: lista explícita. Una tabla nueva de negocio tiene que llevarlo.
select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
     and c.relname <> all (pg_temp.tenant_tables())),
  array['account_deletion_request', -- pedidos de baja de cuentas (no de un comercio), solo service role
        'app_setting',       -- configuración global (minutos para deshacer…), sin acceso desde el cliente
        'business',          -- el propio comercio (su id es el tenant)
        'feedback',          -- por usuario (user_id), sin lectura desde el cliente
        'legal_acceptance',  -- por usuario (user_id), nunca compartida
        'legal_current_version', -- versión vigente de términos y privacidad: global, la ven todos los logueados
        'plan',              -- catálogo público de planes y límites: lo ven todos los logueados
        'profile',           -- por usuario (user_id)
        'push_config',       -- una fila con la URL de send-push, solo service role
        'push_subscription', -- por usuario (user_id): cada persona ve solo las suyas
        'vocabulary_option']::text[], -- catálogo del menú de palabras (clase, turno…): lo ven todos los logueados
  'las únicas tablas sin business_id son las clasificadas a mano');

-- El test no es vacío: todas las tablas con tenant tienen datos del comercio A.
select is(
  (select array_agg(t order by t) from unnest(pg_temp.tenant_tables()) t
   where not (xpath('/row/n/text()', query_to_xml(
     format('select count(*) n from public.%I where business_id = %L', t, '00000000-0000-4000-8000-000000000001'), false, true, ''))
     )[1]::text::int > 0),
  null::text[], 'cada tabla con business_id tiene filas de prueba del comercio A (sumar el seed si hay una nueva)');

-- ===== 2. Matriz de lectura: extraño, dueño de B, alumno de A
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select is(pg_temp.visible_tables('00000000-0000-4000-8000-000000000001', null, '{}'), '{}'::text[],
  'un extraño no ve filas del comercio A en ninguna tabla');
select is((select count(*)::int from public.business where id = '00000000-0000-4000-8000-000000000001'), 0,
  'un extraño no ve el comercio A');
select is((select count(*)::int from public.profile where user_id <> '00000000-0000-4000-8000-0000000000d1'), 0,
  'un extraño no ve perfiles ajenos');
select is((select count(*)::int from public.legal_acceptance where user_id <> '00000000-0000-4000-8000-0000000000d1'), 0,
  'un extraño no ve aceptaciones legales ajenas');
reset role;

select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select is(pg_temp.visible_tables('00000000-0000-4000-8000-000000000001', null, '{}'), '{}'::text[],
  'el dueño de B no ve filas del comercio A en ninguna tabla');
select is((select count(*)::int from public.business where id = '00000000-0000-4000-8000-000000000001'), 0,
  'el dueño de B no ve el comercio A');
reset role;

-- Ana (alumna de A): lo del comercio que es compartido por diseño, y solo lo suyo del resto.
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select is(
  pg_temp.visible_tables('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1',
    array['instructor',        -- los alumnos ven quiénes dan las clases
          'class_template',    -- grilla pública del comercio
          'class_session',     -- agenda del comercio
          'price_option']),    -- precios: los ve el alumno que va a pagar
  '{}'::text[], 'una alumna no ve filas de otros alumnos en ninguna tabla');
select is(
  (select count(*)::int from public.payment_info) + (select count(*)::int from public.staff_notification)
  + (select count(*)::int from public.class_session_change) + (select count(*)::int from public.subscription),
  0, 'una alumna no ve datos de cobro, avisos del profe, cambios de clase ni suscripción del comercio');
select is((select count(*)::int from public.membership where user_id <> '00000000-0000-4000-8000-0000000000b1'), 0,
  'una alumna no ve nombre ni datos de otros alumnos');
reset role;

-- Control positivo: el dueño de A sí ve (si no, la matriz de arriba no probaría nada).
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
select ok(array_length(pg_temp.visible_tables('00000000-0000-4000-8000-000000000001', null, '{}'), 1) >= 10,
  'control: el dueño de A ve sus propias tablas');
reset role;

-- ===== 3. Matriz de escritura sobre filas de A
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'update'), '{}'::text[], 'un extraño no edita nada de A');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'delete'), '{}'::text[], 'un extraño no borra nada de A');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'insert'), '{}'::text[], 'un extraño no inserta nada en A');
reset role;

select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'update'), '{}'::text[], 'el dueño de B no edita nada de A');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'delete'), '{}'::text[], 'el dueño de B no borra nada de A');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'insert'), '{}'::text[], 'el dueño de B no inserta nada en A');
reset role;

select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'update'), '{}'::text[], 'una alumna no edita nada del comercio');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'delete'), '{}'::text[], 'una alumna no borra nada del comercio');
select is(pg_temp.writable_tables('00000000-0000-4000-8000-000000000001', 'insert'), '{}'::text[], 'una alumna no inserta nada en el comercio');
reset role;

-- Control positivo: el dueño de A sí puede editar (clases y datos de cobro).
select pg_temp.login('00000000-0000-4000-8000-0000000000a1');
update public.payment_info set holder_name = 'Profe Gumi' where business_id = '00000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.payment_info where holder_name = 'Profe Gumi'), 1, 'control: el dueño de A edita sus datos de cobro');
reset role;

-- ===== 4. RPC por catálogo: staff-only salvo la lista explícita de alumno
select pg_temp.login('00000000-0000-4000-8000-0000000000d1');
select is(pg_temp.rpcs_not_denied(), '{}'::text[], 'un extraño recibe 42501 en toda RPC de staff');
select is((select count(*)::int from public.get_payment_info('00000000-0000-4000-8000-000000000001')), 0,
  'un extraño no recibe los datos de cobro');
reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000c1');
select is(pg_temp.rpcs_not_denied(), '{}'::text[], 'el dueño de B recibe 42501 en toda RPC de staff de A');
select is((select count(*)::int from public.get_payment_info('00000000-0000-4000-8000-000000000001')), 0,
  'el dueño de B no recibe los datos de cobro de A');
reset role;
select pg_temp.login('00000000-0000-4000-8000-0000000000b1');
select is(pg_temp.rpcs_not_denied(), '{}'::text[], 'una alumna recibe 42501 en toda RPC de staff');
reset role;

-- Toda RPC con parámetro uuid usa nombres que el probe sabe llenar: una nueva con otro nombre falla acá.
select is(
  (select array_agg(distinct p.proname::text order by p.proname::text) from pg_proc p, unnest(p.proargnames, p.proargtypes::oid[]) a(n, t)
   where p.pronamespace = 'public'::regnamespace and p.prosecdef and has_function_privilege('authenticated', p.oid, 'execute')
     and a.t in ('uuid'::regtype::oid, 'uuid[]'::regtype::oid)
     and a.n <> all (array['p_business_id', 'p_session_id', 'p_session_ids', 'p_booking_id', 'p_request_id', 'p_ids', 'p_user_id', 'p_option_id', 'p_notification_id', 'p_period_id',
                          'p_service_id'])), -- get_service_free_starts: pública por diseño, solo devuelve instantes libres
  null::text[], 'toda RPC con ids usa parámetros que el test sabe probar (si no, sumarlos a probe_arg)');

-- ===== 5. Funciones públicas: columnas que devuelven (snapshot; sumar un campo obliga a revisarlo)
select is(
  (select jsonb_object_agg(p.proname, pg_get_function_result(p.oid)) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.proname in
     ('get_public_business', 'get_public_prices', 'get_public_schedule', 'list_public_businesses')),
  '{"get_public_prices": "TABLE(id uuid, kind price_kind, quantity integer, price_ars integer, validity_days integer, name text, conditions text, is_special boolean, people_per_class integer)", "get_public_business": "TABLE(name text, address text, contact_phone text, description text, logo_path text, is_staff boolean, is_paused boolean, bookings_open boolean, latitude numeric, longitude numeric, tags text[])", "get_public_schedule": "TABLE(session_id uuid, title text, starts_at timestamp with time zone, ends_at timestamp with time zone, capacity integer, spots_left integer, cancelled boolean, booked_by_me boolean, my_booking_status booking_status, instructor_name text, instructor_avatar_path text)", "list_public_businesses": "TABLE(slug text, name text, description text, address text, upcoming_classes integer, logo_path text, latitude numeric, longitude numeric)"}'::jsonb,
  'columnas de las funciones públicas (sumar un campo sensible, ej. mail o user_id, rompe esto)');

-- ===== 6. SQL injection
select is(
  (select array_agg(p.proname::text order by p.proname::text) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prosrc ~* '\mexecute\M[^;]*(\|\||format\s*\()'),
  null::text[], 'ninguna función arma SQL dinámico con EXECUTE (concatenación o format)');

select is(
  (select count(*)::int from public.get_public_business($$' or 1=1 --$$))
  + (select count(*)::int from public.get_public_schedule($$' or 1=1 --$$))
  + (select count(*)::int from public.get_public_prices($$' or 1=1 --$$))
  + (select count(*)::int from public.list_public_businesses($$'; drop table public.business; --$$))
  + (select count(*)::int from public.list_public_businesses($$' or 1=1 --$$)),
  0, 'payloads de inyección en slug y búsqueda no devuelven filas');

select ok((select count(*) from public.business) >= 2, 'las tablas siguen ahí tras los payloads');

select * from finish();
rollback;
