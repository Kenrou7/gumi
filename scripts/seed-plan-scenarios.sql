-- Comercios de prueba para ver cada situación de planes sin esperar días (Suscripciones 1/4).
-- Idempotente: corre en cada Deploy de dev (scripts/enable-dev-features.sh) y a mano en local
-- (npm run db:seed-plans). Nunca en producción. Cuentas (contraseña: la de las demás de prueba):
--   profe-cerca@gumi.test     Taller Cercano: 27 clientes activos de 30, el aviso "Estás por llegar…"
--   profe-pasado@gumi.test    Taller Lleno: 35 clientes, pasó el límite: fuera de Explorar
--   profe-prueba@gumi.test    Taller Prueba: 35 clientes con la prueba de 14 días en curso (10 días)
--   profe-vencida@gumi.test   Taller Vencido: 35 clientes con la prueba ya vencida: fuera de Explorar
-- (profe@gumi.test, Estudio Gumi, es el caso con menos de 25 clientes.)
do $$
declare
  s record;
  v_owner uuid;
  v_business uuid;
  v_plan uuid;
  v_client uuid;
  v_pack uuid;
  i integer;
begin
  select id into v_plan from public.plan where code = 'free';
  for s in
    select * from (values
      ('cerca', 'Taller Cercano', 'taller-cercano', 27, null::integer, false),
      ('pasado', 'Taller Lleno', 'taller-lleno', 35, null::integer, false),
      ('prueba', 'Taller Prueba', 'taller-prueba', 35, 10, false),
      ('vencida', 'Taller Vencido', 'taller-vencido', 35, null::integer, true)
    ) as t (tag, name, slug, clients, trial_days_left, trial_over)
  loop
    continue when exists (select 1 from public.business b where b.slug = s.slug);
    v_owner := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_owner, 'authenticated', 'authenticated',
      'profe-' || s.tag || '@gumi.test', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')),
      now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_owner, v_owner::text, 'email',
      jsonb_build_object('sub', v_owner::text, 'email', 'profe-' || s.tag || '@gumi.test'), now(), now(), now());
    insert into public.profile (user_id, full_name) values (v_owner, 'Profe ' || initcap(s.tag))
    on conflict do nothing;

    insert into public.business (name, slug, owner_id, address, latitude, longitude)
    values (s.name, s.slug, v_owner, 'Av. Montes de Oca 900, Barracas, Buenos Aires', -34.63716, -58.38063)
    returning id into v_business;
    insert into public.instructor (business_id, user_id, display_name)
    values (v_business, v_owner, 'Profe ' || initcap(s.tag));
    insert into public.subscription (business_id, plan_id, trial_started_at, trial_ends_at)
    values (v_business, v_plan,
      case when s.trial_days_left is not null then now() - make_interval(days => 14 - s.trial_days_left)
           when s.trial_over then now() - interval '15 days' end,
      case when s.trial_days_left is not null then now() + make_interval(days => s.trial_days_left)
           when s.trial_over then now() - interval '1 day' end);
    insert into public.price_option (business_id, kind, quantity, price_ars) values (v_business, 'single', 1, 5000);
    insert into public.payment_info (business_id, payment_key, holder_name, whatsapp)
    values (v_business, 'gumi.taller', 'Profe ' || initcap(s.tag), '5491155551234');
    insert into public.business_tag (business_id, name) values (v_business, 'alfarería') on conflict do nothing;

    for i in 1..s.clients loop
      v_client := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', v_client, 'authenticated', 'authenticated',
        s.tag || '-' || i || '@seed.gumi.test', now(), now(),
        '{"provider":"email","providers":["email"]}', '{}', '', '', '', '');
      insert into public.membership (business_id, user_id, full_name)
      values (v_business, v_client, 'Cliente ' || i || ' ' || initcap(s.tag));
      insert into public.credit_pack (business_id, user_id, quantity, expires_at, created_by)
      values (v_business, v_client, 4, now() + interval '30 days', v_owner) returning id into v_pack;
      insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, created_by)
      values (v_business, v_client, v_pack, 4, 'pack_load', v_owner);
    end loop;
  end loop;
  -- El conteo guardado (lo que lee Explorar) al día, sin esperar al pg_cron de la noche.
  perform public.refresh_active_client_counts();
  delete from public.notification where created_at > now() - interval '1 minute';
end $$;
