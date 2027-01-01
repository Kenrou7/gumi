-- Seed de carga (carta gJQYDyHn): datos grandes para medir performance en la base LOCAL.
-- Corre después de `npm run db:reset`:  supabase db query -f scripts/perf/seed-load.sql
-- (todo va en un solo bloque `do`: la CLI no acepta varios statements por archivo).
-- NUNCA contra dev ni producción: desactiva triggers y crea miles de filas.
--
--  * 200 comercios en Explorar (perf-1 … perf-200), cada uno con 10 clases en los próximos 7 días.
--  * perf-1 ("Comercio Perf 1", slug perf-1): 300 alumnos, 6 meses de clases pasadas + 1 mes de
--    futuras (3 por día), ~8 reservas por clase, 2 packs por alumno y su libro de créditos.
--  * Usuarios perf-N@perf.test: 1..200 son dueños, 201..500 alumnos de perf-1.

-- Sin triggers: evita generar miles de notificaciones y clases por plantilla.
do $perf$
begin
set session_replication_role = replica;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', uuid_generate_v5(uuid_nil(), 'perf-user-' || n),
       'authenticated', 'authenticated', 'perf-' || n || '@perf.test', '',
       now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from generate_series(1, 500) n;

insert into public.profile (user_id, full_name)
select uuid_generate_v5(uuid_nil(), 'perf-user-' || n), 'Persona Perf ' || n
from generate_series(1, 500) n;

insert into public.business (id, name, slug, owner_id, address, latitude, longitude, listed_in_explore,
                             booker_singular, booker_plural, booker_gender,
                             bookable_singular, bookable_plural, bookable_gender)
select uuid_generate_v5(uuid_nil(), 'perf-biz-' || n), 'Comercio Perf ' || n, 'perf-' || n,
       uuid_generate_v5(uuid_nil(), 'perf-user-' || n), 'Calle ' || n || ', Barracas, Buenos Aires',
       -34.60 - (n % 20) * 0.004, -58.38 - (n % 17) * 0.004, true,
       'alumno', 'alumnos', 'm', 'clase', 'clases', 'f'
from generate_series(1, 200) n;

insert into public.subscription (business_id, plan_id)
select uuid_generate_v5(uuid_nil(), 'perf-biz-' || n), (select id from public.plan where code = 'free')
from generate_series(1, 200) n;

insert into public.instructor (id, business_id, user_id, display_name)
select uuid_generate_v5(uuid_nil(), 'perf-inst-' || n), uuid_generate_v5(uuid_nil(), 'perf-biz-' || n),
       uuid_generate_v5(uuid_nil(), 'perf-user-' || n), 'Profe Perf ' || n
from generate_series(1, 200) n;

insert into public.activity (id, business_id, singular, plural, gender)
select uuid_generate_v5(uuid_nil(), 'perf-act-' || n), uuid_generate_v5(uuid_nil(), 'perf-biz-' || n),
       'clase', 'clases', 'f'
from generate_series(1, 200) n;

insert into public.price_option (business_id, kind, quantity, price_ars, name)
select uuid_generate_v5(uuid_nil(), 'perf-biz-' || n), 'single', 1, 5000, 'Clase suelta'
from generate_series(1, 200) n;

insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
select uuid_generate_v5(uuid_nil(), 'perf-biz-' || n), 'perf.' || n, 'Profe Perf ' || n, '5491155551234'
from generate_series(1, 200) n;

-- Clases de los comercios chicos: 10 en los próximos 7 días.
insert into public.class_session (business_id, instructor_id, activity_id, title, starts_at, ends_at, capacity)
select uuid_generate_v5(uuid_nil(), 'perf-biz-' || n), uuid_generate_v5(uuid_nil(), 'perf-inst-' || n),
       uuid_generate_v5(uuid_nil(), 'perf-act-' || n), 'Alfarería',
       date_trunc('hour', now()) + (d || ' hours')::interval,
       date_trunc('hour', now()) + ((d + 1) || ' hours')::interval, 10
from generate_series(2, 200) n, generate_series(1, 10) d;

-- perf-1: 300 alumnos.
insert into public.membership (business_id, user_id, full_name)
select uuid_generate_v5(uuid_nil(), 'perf-biz-1'), uuid_generate_v5(uuid_nil(), 'perf-user-' || n),
       'Persona Perf ' || n
from generate_series(201, 500) n;

-- perf-1: 3 clases por día entre hace 180 días y dentro de 30 (10, 14 y 18 hs).
insert into public.class_session (id, business_id, instructor_id, activity_id, title, starts_at, ends_at, capacity)
select uuid_generate_v5(uuid_nil(), 'perf-sess-' || d || '-' || h), uuid_generate_v5(uuid_nil(), 'perf-biz-1'),
       uuid_generate_v5(uuid_nil(), 'perf-inst-1'), uuid_generate_v5(uuid_nil(), 'perf-act-1'), 'Alfarería',
       date_trunc('day', now()) + (d || ' days')::interval + (h || ' hours')::interval,
       date_trunc('day', now()) + (d || ' days')::interval + ((h + 1) || ' hours')::interval, 10
from generate_series(-180, 30) d, unnest(array[10, 14, 18]) h;

-- Dos packs por alumno (uno vencido, uno vigente) y su carga en el libro de créditos.
insert into public.credit_pack (id, business_id, user_id, quantity, expires_at, created_by)
select uuid_generate_v5(uuid_nil(), 'perf-pack-' || n || '-' || k), uuid_generate_v5(uuid_nil(), 'perf-biz-1'),
       uuid_generate_v5(uuid_nil(), 'perf-user-' || n), 60,
       now() + (case k when 1 then interval '-30 days' else interval '90 days' end),
       uuid_generate_v5(uuid_nil(), 'perf-user-1')
from generate_series(201, 500) n, generate_series(1, 2) k;

insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
select p.business_id, p.user_id, p.id, p.quantity, 'pack_load', p.created_by from public.credit_pack p
where p.business_id = uuid_generate_v5(uuid_nil(), 'perf-biz-1');

-- ~8 reservas por clase (alumnas distintas en cada una): confirmadas las futuras, asistidas las pasadas.
with sessions as (
  select s.id, s.starts_at, row_number() over (order by s.starts_at) as si
  from public.class_session s where s.business_id = uuid_generate_v5(uuid_nil(), 'perf-biz-1')
), inserted as (
  insert into public.booking (business_id, session_id, user_id, status, seats)
  select uuid_generate_v5(uuid_nil(), 'perf-biz-1'), s.id,
         uuid_generate_v5(uuid_nil(), 'perf-user-' || (201 + ((s.si * 7 + k * 37) % 300))),
         case when s.starts_at < now() then 'attended' else 'confirmed' end::public.booking_status, 1
  from sessions s, generate_series(1, 8) k
  returning id, business_id, user_id
)
insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason)
select i.business_id, i.user_id, p.id, i.id, -1, 'booking'
from inserted i
join public.credit_pack p on p.user_id = i.user_id and p.expires_at > now();

reset session_replication_role;
analyze;
end $perf$;
