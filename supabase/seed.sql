-- Datos de prueba SOLO para la base local (`supabase db reset`).
-- Usuarios de prueba (contraseña local: gumi-local-1234):
--   profe@gumi.test, ana@gumi.test, beto@gumi.test

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000a1',
   'authenticated', 'authenticated', 'profe@gumi.test', extensions.crypt('gumi-local-1234', extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b1',
   'authenticated', 'authenticated', 'ana@gumi.test', extensions.crypt('gumi-local-1234', extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000000b2',
   'authenticated', 'authenticated', 'beto@gumi.test', extensions.crypt('gumi-local-1234', extensions.gen_salt('bf')),
   now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email), now(), now(), now()
from auth.users u
where u.email like '%@gumi.test';

insert into public.business (id, name, slug, owner_id)
values ('00000000-0000-4000-8000-000000000001', 'Estudio Gumi', 'estudio-gumi',
        '00000000-0000-4000-8000-0000000000a1');

insert into public.instructor (id, business_id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-0000000000a1', 'Profe Gumi');

insert into public.membership (business_id, user_id, full_name) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b1', 'Ana Alumna'),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000b2', 'Beto Alumno');

insert into public.class_template (id, business_id, instructor_id, title, weekday, start_time, duration_minutes, capacity)
values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000011', 'Yoga', 1, '18:00', 60, 10),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000011', 'Pilates', 3, '19:30', 60, 8);

-- Próximas clases (hora de Buenos Aires) a partir de mañana.
insert into public.class_session (business_id, template_id, instructor_id, title, starts_at, ends_at, capacity)
select t.business_id, t.id, t.instructor_id, t.title,
       ((current_date + d)::timestamp + t.start_time) at time zone 'America/Argentina/Buenos_Aires',
       ((current_date + d)::timestamp + t.start_time + make_interval(mins => t.duration_minutes))
         at time zone 'America/Argentina/Buenos_Aires',
       t.capacity
from public.class_template t
cross join generate_series(1, 14) d
where extract(dow from current_date + d) = t.weekday;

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
