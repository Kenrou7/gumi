-- Datos de prueba para la base local (`npm run db:reset`) y para dev (job `seed` del Deploy).
-- Usuarios de prueba: profe@gumi.test, ana@gumi.test, beto@gumi.test.
-- El repo es público: la contraseña no vive acá. Se crean con una al azar y
-- scripts/set-test-passwords.sh les pone la de SEED_TEST_PASSWORD (.env.test en local,
-- secret del Environment development en dev). Sin ella, entran con el código por mail.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a1',
   'authenticated', 'authenticated', 'profe@gumi.test', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b1',
   'authenticated', 'authenticated', 'ana@gumi.test', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b2',
   'authenticated', 'authenticated', 'beto@gumi.test', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email), now(), now(), now()
from auth.users u
where u.email like '%@gumi.test';

insert into public.business (id, name, slug, owner_id, address, latitude, longitude,
                             booker_singular, booker_plural, booker_gender,
                             bookable_singular, bookable_plural, bookable_gender)
values ('00000000-0000-4000-8000-000000000001', 'Estudio Gumi', 'estudio-gumi',
        '00000000-0000-4000-8000-0000000000a1', 'Av. Montes de Oca 900, Barracas, Buenos Aires',
        -34.63716, -58.38063, 'alumno', 'alumnos', 'm', 'clase', 'clases', 'f');

-- El comercio de prueba habla de clases y alumnos (el resto arranca neutro: turnos y clientes).
insert into public.activity (id, business_id, singular, plural, gender)
values ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000001',
        'clase', 'clases', 'f');

-- Plan Gratis activo: sin suscripción el comercio no figura en Explorar.
insert into public.subscription (business_id, plan_id)
select '00000000-0000-4000-8000-000000000001', p.id from public.plan p where p.code = 'free';

insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-0000000000a1', 'Profe Gumi');

insert into public.membership (business_id, user_id, full_name) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 'Ana Alumna'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', 'Beto Alumno');

insert into public.class_template (id, business_id, instructor_id, activity_id, title, weekday, start_time, duration_minutes, capacity)
values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000031', 'Alfarería', 1, '18:00', 60, 10),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000031', 'Alfarería en torno', 3, '19:30', 60, 8);

-- Las próximas clases las genera solo el trigger de class_template.

-- Ana tiene un pack con 4 clases; Beto todavía no tiene créditos.
with pack as (
  insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
  values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1',
          4, now() + interval '30 days', '00000000-0000-4000-8000-0000000000a1')
  returning id
)
insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1',
       pack.id, 4, 'pack_load', '00000000-0000-4000-8000-0000000000a1'
from pack;

-- Comercio listo para reservar (carta iIaCHM3i): un precio de clase suelta y datos de cobro.
insert into public.price_option (business_id, kind, quantity, price_ars)
values ('00000000-0000-4000-8000-000000000001', 'single', 1, 5000);

-- Servicios de ejemplo (carta iB1PEd7G).
insert into public.service (business_id, name, duration_minutes, price_ars)
values ('00000000-0000-4000-8000-000000000001', 'Alfarería inicial', 90, 55000),
       ('00000000-0000-4000-8000-000000000001', 'Torno de alfarería', 60, 65000);

-- Etiquetas de ejemplo (carta yVoAXjEf).
insert into public.business_tag (business_id, name)
values ('00000000-0000-4000-8000-000000000001', 'alfarería'),
       ('00000000-0000-4000-8000-000000000001', 'torno');

insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
values ('00000000-0000-4000-8000-000000000001', 'gumi.estudio', 'Profe Gumi', '5491155551234');

-- Conteo guardado de clientes activos (lo que lee Explorar); en dev lo renueva pg_cron cada noche.
select public.refresh_active_client_counts();

-- Los datos de prueba no deben arrancar con avisos (los triggers los generan al sembrar).
delete from public.notification;

-- Local, tests y dev: "Horas libres", planes y herramientas de prueba prendidos (en producción la
-- migración los deja apagados).
update public.app_setting set int_value = 1
where key in ('feature_free_hours', 'feature_plans', 'feature_dev_tools');
