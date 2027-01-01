-- Privacidad de personas: cuatro actores (sin sesión, alumna, profe de otro comercio, otra profe del
-- mismo comercio) contra cada tabla y función que expone identidad de alumnos, más un guardia de
-- catálogo: una función security definer, una función que devuelve datos de personas o una tabla con
-- datos de personas que no esté en las listas "revisadas" de abajo hace fallar el CI hasta que
-- alguien decida quién la ve (y la pruebe acá o en roster_privacy.test.sql).
--   npm run db:test
begin;
select plan(20);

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

-- 'ok' si la consulta devuelve filas sin error, 'empty' si no devuelve ninguna, o el sqlstate.
create function pg_temp.probe(p_sql text) returns text language plpgsql as $$
declare n bigint;
begin
  execute format('select count(*) from (%s) q', p_sql) into n;
  return case when n > 0 then 'ok' else 'empty' end;
exception when others then
  return sqlstate;
end $$;

-- ===== Revisadas: lo nuevo hay que agregarlo acá con su motivo.
-- Funciones security definer de public.
create function pg_temp.reviewed_functions() returns text[] language sql as $$
  select array[
    'payment_event_apply_refund', 'payment_log_event', 'payment_request_log_event',
    'payment_request_stamp_versions', 'price_option_record_version',  -- triggers de pagos/packs: sin datos de personas
    'add_over_capacity', 'adjust_credits', 'anonymize_user', 'approve_pending_booking', 'assert_staff', 'book_session',
    'cancel_booking', 'cancel_class_session', 'class_template_resync', 'confirm_payment_request',
    'booking_guard_deactivated', 'legal_acceptance_guard', 'booking_undo_minutes', 'cancel_future_bookings', 'create_business', 'create_credit_purchase', 'create_payment_request', 'deactivate_my_account',
    'create_notification', 'get_my_notifications', 'get_unread_notification_count', 'mark_all_notifications_read',
    'mark_notification_read', 'notify_booking_inserted', 'notify_booking_status_changed', 'notify_session_changed',
    'purge_old_notifications', 'notify_credits_granted', 'notify_new_student', 'notify_class_full',
    'notify_expiring_credit_packs',
    -- web push (E46VHMVg): suscripciones de cada persona y el lote que solo lee la Edge Function (service_role)
    'save_push_subscription', 'delete_push_subscriptions', 'claim_push_batch', 'request_push_drain',
    'push_has_pending', 'push_tick', 'notify_push_on_notifications',
    'ensure_class_sessions','ensure_student_membership', 'export_my_data', 'feedback_enforce_daily_limit',
    'generate_class_sessions', 'get_my_bookings', 'get_my_businesses', 'list_business_tags', 'get_my_credit_history', 'get_my_credits', 'get_my_payment_requests',
    'get_checkout_payment_info', 'get_payment_info', 'get_public_business', 'get_public_prices', 'get_public_schedule',
    'get_session_history',
    'get_service_free_starts',  -- solo instantes libres de un servicio, sin personas
    'get_business_booking_mode_by_slug',  -- solo el formato de reserva (texto)
    'is_feature_enabled',  -- solo un sí/no de un interruptor global, sin personas
    'preview_booking_mode_change',  -- solo conteos y qué falta; solo staff
    'release_empty_class_session',  -- trigger interno, sin datos hacia afuera
    'set_booking_mode',  -- cambia el formato; solo staff; devuelve conteos
    'get_pending_payment_requests', 'get_pending_requests', 'get_session_roster',
    'get_sessions_attendees', 'get_student_contact', 'get_students_overview',
    'get_student_credit_expiries',  -- staff del comercio: solo cantidades y fechas, sin identidades
    'grant_pack', 'is_business_member', 'is_business_staff', 'is_logo_folder_staff', 'is_session_instructor', 'is_slug_available',
    'join_business', 'leave_business', 'list_public_businesses', 'mark_attendance', 'my_role', 'next_usable_pack',
    'reactivate_my_account', 'reject_payment_request', 'reject_pending_booking', 'release_stale_pending_bookings',
    'reorder_price_options', 'delete_price_option', 'get_sold_price_option_ids', 'price_option_is_sold',
    'reschedule_class_session', 'set_booking_seats', 'delete_class_session',
    -- cerrar días: solo cuentas de clases y reservas, sin identidades; staff del comercio
    'cancel_session_core', 'assert_closable_range', 'preview_close_days', 'close_days', 'delete_closed_period',
    'forbid_booking_when_paused', 'has_active_business', 'set_business_paused',
    'business_booking_ready', 'validate_booking', 'student_can_book', 'forbid_pending_booking_when_not_ready',
    -- planes y límites (Suscripciones 1/4): conteos y datos del comercio; ninguna identidad de cliente
    'accepts_new_clients', 'app_setting_int', 'business_exhibited', 'business_featured', 'count_active_clients',
    'dev_expire_premium_trial', 'effective_plan', 'enforce_pack_limit', 'get_featured_slugs', 'get_plan_status',
    'get_public_accepting_clients', 'refresh_active_client_counts', 'start_premium_trial',
    -- vocabulario del comercio (7jiF5TQF): solo palabras, ningún dato de personas
    'default_activity_id', 'class_template_fill_activity', 'class_session_fill_activity',
    'class_template_sync_activity', 'get_or_create_activity', 'set_business_bookable_word', 'get_business_vocabulary', 'get_business_vocabulary_by_slug'
  ]
$$;

-- Funciones que devuelven columnas con datos de personas (por catálogo) y quién las ve.
create function pg_temp.reviewed_person_functions() returns text[] language sql as $$
  select array[
    'get_my_bookings',              -- las reservas de quien llama
    'get_my_credit_history',        -- los movimientos de quien llama
    'get_my_notifications',         -- los avisos de quien llama (nombre de alumno solo en los del profe de la clase)
    'get_my_payment_requests',      -- los pedidos de quien llama
    'get_pending_payment_requests', -- staff del comercio
    'get_pending_requests',         -- profe de la clase
    'get_public_schedule',          -- solo el nombre del profe, nunca alumnos
    'get_session_roster',           -- profe de la clase
    'get_sessions_attendees',       -- profe de la clase
    'get_student_contact',          -- staff del comercio
    'get_students_overview'         -- staff del comercio
  ]
$$;

-- Tablas y vistas de public con columnas de personas y quién las ve.
create function pg_temp.reviewed_person_tables() returns text[] language sql as $$
  select array[
    'booking',            -- el propio alumno o el profe de la clase
    'credit_ledger',      -- el propio alumno o el staff
    'credit_pack',        -- el propio alumno o el staff
    'feedback',           -- nadie desde el cliente (solo insert); lo lee el dueño de Gumi en el panel
    'instructor',         -- el nombre del profe es público por diseño
    'legal_acceptance',   -- solo la propia persona
    'membership',         -- la propia alumna o el staff del comercio
    'payment_request',    -- el propio alumno o el staff
    'profile',            -- la propia persona o el staff de un comercio donde es miembro
    'push_subscription',  -- solo la propia persona (y la Edge Function de envío con service_role)
    'notification',       -- solo su destinatario (el nombre del alumno, solo el profe de esa clase)
    'staff_notification', -- el profe de la clase
    'service_appointment' -- la propia persona o el staff (provisorio: la carta 4/5, reservar, revisa quién ve la identidad)
  ]
$$;

-- Llamadas que devuelven identidades de alumnos (para que nadie más que quien corresponde las lea).
create function pg_temp.identity_calls(p_biz uuid, p_session uuid, p_student uuid) returns text[] language sql as $$
  select array[
    format('get_session_roster(%L)', p_session),
    format('get_sessions_attendees(%L, array[%L]::uuid[])', p_biz, p_session),
    format('get_pending_requests(%L)', p_biz),
    format('get_pending_payment_requests(%L)', p_biz),
    format('get_students_overview(%L)', p_biz),
    format('get_student_contact(%L, %L)', p_biz, p_student)]
$$;

-- Llamadas que NO terminaron en "permiso denegado".
create function pg_temp.calls_not_denied(p_calls text[]) returns text[] language sql as $$
  select coalesce(array_agg(c order by c), '{}') from unnest(p_calls) c
  where pg_temp.probe('select * from public.' || c) <> '42501'
$$;

-- ===== 1. Guardias de catálogo
select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prokind = 'f'
     and p.proname <> all (pg_temp.reviewed_functions())),
  '{}'::text[], 'toda función security definer está revisada (si falla: decidí quién la ve y sumala a la lista)');

select is(
  (select coalesce(array_agg(n order by n), '{}') from unnest(pg_temp.reviewed_functions()) n
   where not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = n)),
  '{}'::text[], 'la lista de funciones revisadas no tiene funciones que ya no existen');

select is(
  (select coalesce(array_agg(distinct p.proname::text), '{}') from pg_proc p,
        unnest(p.proargnames, p.proargmodes) as a(name, mode)
   where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
     and a.mode in ('t', 'o', 'b')
     and a.name in ('full_name', 'email', 'contact_email', 'phone', 'avatar_path', 'user_id', 'display_name',
                    'student_name', 'instructor_name')
     and p.proname <> all (pg_temp.reviewed_person_functions())),
  '{}'::text[], 'toda función que devuelve datos de personas está revisada');

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
     and c.relname <> all (pg_temp.reviewed_person_tables())
     and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                 and a.attname in ('full_name', 'email', 'contact_email', 'phone', 'avatar_path', 'user_id', 'display_name'))),
  '{}'::text[], 'toda tabla o vista con datos de personas está revisada');

select is(
  (select coalesce(array_agg(n order by n), '{}') from unnest(pg_temp.reviewed_person_tables()) n
   where not exists (select 1 from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname = n)),
  '{}'::text[], 'la lista de tablas revisadas no tiene tablas que ya no existen');

-- ===== Datos: Beto con rastro en cada tabla; Eva (otra profe del comercio) y el comercio B.
\set biz '''00000000-0000-4000-8000-000000000001'''
\set teacher '''00000000-0000-4000-8000-0000000000a1'''
\set ana '''00000000-0000-4000-8000-0000000000b1'''
\set beto '''00000000-0000-4000-8000-0000000000b2'''
\set eva '''00000000-0000-4000-8000-0000000000e1'''
\set owner_b '''00000000-0000-4000-8000-0000000000c1'''
\set s_a '''00000000-0000-4000-8000-0000000000f1'''
\set instr_eva '''00000000-0000-4000-8000-000000000013'''

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000', :eva, 'authenticated', 'authenticated', 'eva@gumi.test'),
  ('00000000-0000-0000-0000-000000000000', :owner_b, 'authenticated', 'authenticated', 'dueno-b@gumi.test');
insert into public.instructor (id, business_id, user_id, display_name) values (:instr_eva, :biz, :eva, 'Eva Profe');
insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000002', 'Comercio B', 'comercio-b', :owner_b);
insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', :owner_b, 'Profe B');

-- La clase la da el profe del seed (no Eva), con Beto anotado.
insert into public.class_session (id, business_id, instructor_id, title, starts_at, ends_at, capacity)
values (:s_a, :biz, '00000000-0000-4000-8000-000000000011', 'Clase de A',
        now() + interval '3 days', now() + interval '3 days 1 hour', 5);
insert into public.booking (id, business_id, session_id, user_id, status)
values ('00000000-0000-4000-8000-0000000000e2', :biz, :s_a, :beto, 'pending');
insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
values (:biz, 'pending_booking', '00000000-0000-4000-8000-0000000000e2', :beto, :s_a);
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
values ('00000000-0000-4000-8000-000000000051', :biz, :beto, 4, now() + interval '30 days', :teacher);
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
values (:biz, :beto, '00000000-0000-4000-8000-000000000051', 4, 'pack_load', :teacher);
insert into public.payment_request (id, business_id, user_id, total_ars, lines)
values ('00000000-0000-4000-8000-000000000071', :biz, :beto, 5000, '[]');
insert into public.legal_acceptance (user_id, kind, version) values (:beto, 'terms', 'test');
insert into public.profile (user_id, full_name, phone) values (:beto, 'Beto Alumno', '+54 9 11 5555-5555')
on conflict (user_id) do nothing;

-- Sin esto los chequeos de abajo pasarían "porque no había nada que ver".
create function pg_temp.tables_without_rows_of(p_user uuid) returns text[] language plpgsql as $$
declare t text; n bigint; out text[] := '{}';
begin
  foreach t in array array['booking', 'credit_ledger', 'credit_pack', 'legal_acceptance', 'membership',
                           'payment_request', 'profile', 'staff_notification'] loop
    execute format('select count(*) from public.%I where user_id = %L', t, p_user) into n;
    if n = 0 then out := out || t; end if;
  end loop;
  return out;
end $$;
select is(pg_temp.tables_without_rows_of(:beto), '{}'::text[], 'Beto tiene filas en cada tabla con datos de personas');

-- ===== 2. Sin sesión
set local role anon;
select is(
  (select coalesce(array_agg(t order by t), '{}') from unnest(pg_temp.reviewed_person_tables()) t
   where pg_temp.probe(format('select * from public.%I', t)) <> '42501'),
  '{}'::text[], 'sin sesión ninguna tabla con datos de personas se puede leer');
select is(pg_temp.calls_not_denied(pg_temp.identity_calls(:biz, :s_a, :beto)), '{}'::text[],
  'sin sesión ninguna función con identidades responde');
select pg_temp.logout();

-- ===== 3. Alumna: solo lo suyo
select pg_temp.login(:ana);
select is(
  (select coalesce(array_agg(t order by t), '{}') from unnest(pg_temp.reviewed_person_tables()) t
   where t <> 'instructor' -- el nombre del profe es público
     and pg_temp.probe(format('select * from public.%I where user_id <> %L', t, :ana)) not in ('empty', '42501')),
  '{}'::text[], 'una alumna no ve filas de otras personas en ninguna tabla');
select is(pg_temp.calls_not_denied(pg_temp.identity_calls(:biz, :s_a, :beto)), '{}'::text[],
  'una alumna no lee identidades por ninguna función');
select pg_temp.logout();

-- ===== 4. Profe de otro comercio
select pg_temp.login(:owner_b);
select is(
  (select coalesce(array_agg(t order by t), '{}') from unnest(pg_temp.reviewed_person_tables()) t
   where t <> 'instructor'
     and pg_temp.probe(format('select * from public.%I where user_id in (%L, %L)', t, :ana, :beto)) not in ('empty', '42501')),
  '{}'::text[], 'un profe de otro comercio no ve a los alumnos de este');
select is(pg_temp.calls_not_denied(pg_temp.identity_calls(:biz, :s_a, :beto)), '{}'::text[],
  'un profe de otro comercio no lee identidades por ninguna función');
select pg_temp.logout();

-- ===== 5. Otra profe del mismo comercio: no ve a quién anotó el profe de otra clase
select pg_temp.login(:eva);
select is(pg_temp.probe(format('select * from public.get_session_roster(%L)', :s_a)), '42501',
  'otra profe del comercio no lee la lista de una clase ajena');
select is(pg_temp.probe(format('select * from public.get_sessions_attendees(%L, array[%L]::uuid[])', :biz, :s_a)),
  'empty', 'otra profe del comercio no ve los anotados de una clase ajena');
select is(pg_temp.probe(format('select * from public.get_pending_requests(%L) where session_id = %L', :biz, :s_a)),
  'empty', 'otra profe del comercio no ve las solicitudes de una clase ajena');
select is(
  pg_temp.probe(format('select * from public.booking where session_id = %L', :s_a))
    || pg_temp.probe(format('select * from public.staff_notification where session_id = %L', :s_a)),
  'emptyempty', 'otra profe del comercio no ve reservas ni avisos de una clase ajena');
select pg_temp.logout();

-- ===== 6. La página pública solo trae números y el nombre del profe
select is(
  (select coalesce(array_agg(distinct a.name), '{}') from pg_proc p,
        unnest(p.proargnames, p.proargmodes) as a(name, mode)
   where p.pronamespace = 'public'::regnamespace and p.proname in ('get_public_schedule', 'get_public_business')
     and a.mode in ('t', 'o', 'b')
     and a.name in ('user_id', 'full_name', 'email', 'phone', 'avatar_path', 'student_name')),
  '{}'::text[], 'las funciones públicas no devuelven datos de alumnos');

-- ===== 7. Contacto (nombre, mail y teléfono): solo el staff del comercio y solo de sus miembros
-- Es lo que avisa la pantalla de reserva ("El comercio va a ver tu nombre, mail y teléfono").
select pg_temp.login(:teacher);
select is(
  (select count(*)::int from public.get_student_contact(:biz, :beto) where phone is not null and contact_email is not null),
  1, 'el profe del comercio ve el mail y el teléfono de un miembro');
select is(pg_temp.probe(format('select * from public.get_student_contact(%L, %L)', :biz, :owner_b)),
  'empty', 'el profe del comercio no ve el contacto de quien no es miembro');
select pg_temp.logout();

select pg_temp.login(:owner_b);
select is(pg_temp.probe(format('select * from public.get_student_contact(%L, %L)', :biz, :beto)),
  '42501', 'el profe de otro comercio no ve el contacto, aunque conozca el id');
select pg_temp.logout();

select * from finish();
rollback;
