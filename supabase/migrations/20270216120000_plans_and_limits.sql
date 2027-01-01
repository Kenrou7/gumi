-- Suscripciones 1/4: planes nuevos, clientes activos, límites y prueba premium de 14 días.
-- Todo sale APAGADO en producción: el interruptor 'feature_plans' de app_setting (0 = apagado).
-- Apagado no corre ningún límite (ni el de clientes ni el de packs), todos los comercios figuran
-- en Explorar y nadie ve nada de planes. Dev y local lo prenden aparte (enable-dev-features.sh y
-- supabase/seed.sql). En producción, sin Deploy:
--   update public.app_setting set int_value = 1 where key = 'feature_plans';
-- Compatible hacia atrás: solo agrega columnas, tablas y funciones; lo que ya existía cambia de
-- cuerpo pero no de firma. El error 'member_limit_reached' conserva su nombre (la web vieja lo
-- traduce a un mensaje).

-- ---------------------------------------------------------------- ajustes
insert into public.app_setting (key, int_value) values
  ('feature_plans', 0),
  ('feature_dev_tools', 0),                 -- botones de prueba (adelantar la prueba); solo dev/local
  ('active_client_window_months', 6),       -- ventana del cliente activo; va a bajar con el tiempo
  ('premium_trial_days', 14),
  ('client_limit_warning_margin', 5),       -- avisa cuando faltan N clientes para el límite (25 de 30)
  ('client_limit_warning_days', 3)          -- cada cuántos días se vuelve a mostrar el aviso
on conflict (key) do nothing;

create function public.app_setting_int(p_key text, p_default integer)
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce((select s.int_value from public.app_setting s where s.key = p_key), p_default)
$$;
revoke all on function public.app_setting_int(text, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------- planes
alter table public.plan
  add column max_packs integer check (max_packs > 0),            -- null = ilimitados
  add column featured boolean not null default false,            -- "destacado" en Explorar
  add column limit_is_hard boolean not null default false;       -- al pasar el límite: sale de Explorar y no suma clientes
comment on column public.plan.max_active_members is 'Clientes activos permitidos; null = ilimitados';

-- Valores de la carta Suscripciones 1/4 (precio final, sin IVA aparte). Los planes viejos no
-- tienen suscripciones: se reemplazan en el lugar.
update public.plan set code = 'intermediate', name = 'Intermedio', price_ars = 34900,
  max_active_members = 500, max_packs = 5, configurable_cancellation = true
where code = 'basic';
update public.plan set code = 'high', name = 'Alto', price_ars = 44900,
  max_active_members = null, max_packs = null, configurable_cancellation = true, featured = true
where code = 'deluxe';
update public.plan set max_packs = 1, limit_is_hard = true where code = 'free';

-- ---------------------------------------------------------------- prueba premium
alter table public.subscription
  add column trial_started_at timestamptz,
  add column trial_ends_at timestamptz,
  add constraint subscription_trial_shape check ((trial_started_at is null) = (trial_ends_at is null));

-- Plan que rige hoy: durante la prueba, el Intermedio; después, el de la suscripción.
create function public.effective_plan(p_business_id uuid)
returns public.plan
language sql stable security definer set search_path = ''
as $$
  select p.* from public.subscription sub
  join public.plan p on p.id = case
    when sub.trial_ends_at > now() then (select t.id from public.plan t where t.code = 'intermediate')
    else sub.plan_id end
  where sub.business_id = p_business_id and sub.status = 'active'
$$;
revoke all on function public.effective_plan(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- clientes activos
-- Activo = recibió o usó al menos 1 crédito en el comercio dentro de la ventana (una clase suelta
-- también cuenta). Los bloqueados no cuentan.
create function public.count_active_clients(p_business_id uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(distinct l.user_id)::integer
  from public.credit_ledger l
  join public.membership m on m.business_id = l.business_id and m.user_id = l.user_id
  where l.business_id = p_business_id and m.status = 'active'
    and (l.reason in ('pack_load', 'booking') or (l.reason = 'manual_adjustment' and l.delta > 0))
    and l.created_at >= now() - make_interval(months => public.app_setting_int('active_client_window_months', 6))
$$;
revoke all on function public.count_active_clients(uuid) from public, anon, authenticated;

-- Conteo guardado por comercio: lo renueva pg_cron una vez por día. Explorar lo lee de acá, así
-- ninguna pantalla pública recorre el libro de créditos.
create table public.business_client_stats (
  business_id uuid primary key references public.business (id) on delete cascade,
  active_clients integer not null check (active_clients >= 0),
  refreshed_at timestamptz not null default now()
);
alter table public.business_client_stats enable row level security;
revoke all on public.business_client_stats from anon, authenticated;
grant select on public.business_client_stats to authenticated;
create policy business_client_stats_select on public.business_client_stats for select to authenticated
  using (public.is_business_staff(business_id));

create function public.refresh_active_client_counts()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.business_client_stats (business_id, active_clients, refreshed_at)
  select b.id, public.count_active_clients(b.id), now() from public.business b
  on conflict (business_id) do update
    set active_clients = excluded.active_clients, refreshed_at = excluded.refreshed_at;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.refresh_active_client_counts() from public, anon, authenticated;
-- 07:00 UTC = 04:00 en Argentina.
select cron.schedule('refresh-active-clients', '0 7 * * *', 'select public.refresh_active_client_counts()');

-- ¿El comercio puede sumar un cliente nuevo? Límite duro (Gratis): con el cupo lleno no. Se mira
-- en vivo (un solo comercio), no el conteo guardado.
create function public.accepts_new_clients(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not public.is_feature_enabled('plans') or coalesce((
    select not p.limit_is_hard or p.max_active_members is null
           or public.count_active_clients(p_business_id) < p.max_active_members
    from public.effective_plan(p_business_id) p), true)
$$;
revoke all on function public.accepts_new_clients(uuid) from public, anon, authenticated;

-- ¿Figura en Explorar? Con el interruptor apagado, siempre. Prendido, solo si no pasó su límite
-- duro (conteo guardado: se actualiza por la noche).
create function public.business_exhibited(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not public.is_feature_enabled('plans') or coalesce((
    select not p.limit_is_hard or p.max_active_members is null
           or coalesce((select st.active_clients from public.business_client_stats st
                        where st.business_id = p_business_id), 0) <= p.max_active_members
    from public.effective_plan(p_business_id) p), true)
$$;
revoke all on function public.business_exhibited(uuid) from public, anon, authenticated;

create function public.business_featured(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_feature_enabled('plans')
     and coalesce((select p.featured from public.effective_plan(p_business_id) p), false)
$$;
revoke all on function public.business_featured(uuid) from public, anon, authenticated;

-- Altas de clientes: el tope del plan reemplaza al viejo conteo de membresías. Mismo error.
create or replace function public.ensure_student_membership(p_business_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status public.membership_status;
  v_name text;
begin
  if public.is_business_staff(p_business_id) then
    raise exception 'staff_cannot_book' using errcode = 'P0001';
  end if;

  select m.status into v_status from public.membership m
  where m.business_id = p_business_id and m.user_id = v_uid;
  if found then
    if v_status = 'blocked' then
      raise exception 'membership_blocked' using errcode = 'P0001';
    end if;
    return;
  end if;

  select pr.full_name into v_name from public.profile pr where pr.user_id = v_uid;
  if v_name is null then
    raise exception 'profile_required' using errcode = 'P0001';
  end if;

  -- Serializa las altas de un mismo comercio para que el tope no se pase en paralelo.
  perform 1 from public.business b where b.id = p_business_id for no key update;
  if not public.accepts_new_clients(p_business_id) then
    raise exception 'member_limit_reached' using errcode = 'P0001';
  end if;

  insert into public.membership (business_id, user_id, full_name)
  values (p_business_id, v_uid, v_name)
  on conflict (business_id, user_id) do nothing;
end $$;

-- ---------------------------------------------------------------- límite de packs
-- Al bajar de plan conserva los que tiene; no puede crear ni reactivar uno hasta estar dentro.
create function public.enforce_pack_limit()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_max integer;
begin
  if new.kind <> 'pack' or not new.active or not public.is_feature_enabled('plans') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.active then
    return new; -- ya contaba: editarlo no suma uno
  end if;
  select p.max_packs into v_max from public.effective_plan(new.business_id) p;
  if v_max is not null and (
    select count(*) from public.price_option o
    where o.business_id = new.business_id and o.kind = 'pack' and o.active and o.id <> new.id
  ) >= v_max then
    raise exception 'pack_limit_reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.enforce_pack_limit() from public, anon, authenticated;
create trigger price_option_enforce_pack_limit before insert or update of active on public.price_option
  for each row execute function public.enforce_pack_limit();

-- ---------------------------------------------------------------- prueba premium
-- Solo el dueño, con consentimiento explícito, una sola vez por comercio, desde el plan Gratis.
create function public.start_premium_trial(p_business_id uuid, p_consent boolean)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare
  v_sub public.subscription;
  v_plan_code text;
  v_ends timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.business b where b.id = p_business_id and b.owner_id = (select auth.uid())) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.is_feature_enabled('plans') then
    raise exception 'plans_disabled' using errcode = 'P0001';
  end if;
  if p_consent is not true then
    raise exception 'consent_required' using errcode = 'P0001';
  end if;
  select * into v_sub from public.subscription s
  where s.business_id = p_business_id and s.status = 'active' for update;
  if not found then
    raise exception 'no_subscription' using errcode = 'P0001';
  end if;
  if v_sub.trial_started_at is not null then
    raise exception 'trial_already_used' using errcode = 'P0001';
  end if;
  select p.code into v_plan_code from public.plan p where p.id = v_sub.plan_id;
  if v_plan_code <> 'free' then
    raise exception 'trial_not_available' using errcode = 'P0001';
  end if;
  v_ends := now() + make_interval(days => public.app_setting_int('premium_trial_days', 14));
  update public.subscription set trial_started_at = now(), trial_ends_at = v_ends where id = v_sub.id;
  return v_ends;
end $$;
revoke all on function public.start_premium_trial(uuid, boolean) from public, anon;
grant execute on function public.start_premium_trial(uuid, boolean) to authenticated;

-- Solo dev/local (feature_dev_tools): vence la prueba en curso para ver el estado "prueba vencida".
create function public.dev_expire_premium_trial(p_business_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_feature_enabled('dev_tools') then
    raise exception 'dev_tools_disabled' using errcode = 'P0001';
  end if;
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.subscription set trial_ends_at = now() - interval '1 minute'
  where business_id = p_business_id and status = 'active' and trial_ends_at > now();
end $$;
revoke all on function public.dev_expire_premium_trial(uuid) from public, anon;
grant execute on function public.dev_expire_premium_trial(uuid) to authenticated;

-- ---------------------------------------------------------------- estado para la pantalla
-- Lo ve solo el staff del comercio. Con el interruptor apagado devuelve enabled = false y nada más.
-- state: ok | near (faltan <= margen clientes) | over (pasó el límite).
create function public.get_plan_status(p_business_id uuid)
returns table (
  enabled boolean, plan_code text, plan_name text, price_ars integer,
  max_active_members integer, max_packs integer, featured boolean,
  active_clients integer, active_packs integer,
  state text, exhibited boolean, accepting_clients boolean,
  trial_ends_at timestamptz, trial_available boolean, warning_days integer, dev_tools boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_plan public.plan;
  v_sub public.subscription;
  v_clients integer;
  v_state text := 'ok';
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.is_feature_enabled('plans') then
    return query select false, null::text, null::text, null::integer, null::integer, null::integer,
      false, 0, 0, 'ok', true, true, null::timestamptz, false, 0, false;
    return;
  end if;
  v_plan := public.effective_plan(p_business_id);
  select * into v_sub from public.subscription s where s.business_id = p_business_id and s.status = 'active';
  v_clients := public.count_active_clients(p_business_id);
  if v_plan.max_active_members is not null then
    if v_clients > v_plan.max_active_members then
      v_state := 'over';
    elsif v_plan.max_active_members - v_clients <= public.app_setting_int('client_limit_warning_margin', 5) then
      v_state := 'near';
    end if;
  end if;
  return query select true, v_plan.code, v_plan.name, v_plan.price_ars, v_plan.max_active_members,
    v_plan.max_packs, v_plan.featured, v_clients,
    (select count(*)::integer from public.price_option o
     where o.business_id = p_business_id and o.kind = 'pack' and o.active),
    v_state,
    -- "exhibited" en vivo para que el cartel acompañe lo que ve el profe al instante.
    (not v_plan.limit_is_hard or v_plan.max_active_members is null or v_clients <= v_plan.max_active_members),
    (not v_plan.limit_is_hard or v_plan.max_active_members is null or v_clients < v_plan.max_active_members),
    v_sub.trial_ends_at,
    (v_sub.trial_started_at is null and exists (select 1 from public.plan f where f.id = v_sub.plan_id and f.code = 'free')),
    public.app_setting_int('client_limit_warning_days', 3),
    public.is_feature_enabled('dev_tools');
end $$;
revoke all on function public.get_plan_status(uuid) from public, anon;
grant execute on function public.get_plan_status(uuid) to authenticated;

-- Para la pantalla del alumno que llega por el link: ¿el comercio está sumando clientes?
create function public.get_public_accepting_clients(p_slug text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select public.accepts_new_clients(b.id) from public.business b where b.slug = p_slug), true)
$$;
revoke all on function public.get_public_accepting_clients(text) from public;
grant execute on function public.get_public_accepting_clients(text) to anon, authenticated;

-- Sello "Destacado": de las slugs dadas, cuáles lo son.
create function public.get_featured_slugs(p_slugs text[])
returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(b.slug), '{}') from public.business b
  where b.slug = any (p_slugs) and public.business_featured(b.id)
$$;
revoke all on function public.get_featured_slugs(text[]) from public;
grant execute on function public.get_featured_slugs(text[]) to anon, authenticated;

-- ---------------------------------------------------------------- Explorar
-- Mismas firmas que antes. Cambia el cuerpo: fuera los que pasaron su límite, destacados primero.
create or replace function public.list_public_businesses(
  p_query text default null, p_limit integer default 20, p_offset integer default 0,
  p_tag text default null
)
returns table (
  slug text, name text, description text, address text, upcoming_classes integer, logo_path text,
  latitude numeric, longitude numeric
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path, b.latitude, b.longitude
  from public.business b
  where b.listed_in_explore and b.paused_at is null
    and not public.is_business_staff(b.id)
    and public.business_booking_ready(b.id)
    and public.business_exhibited(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
    and (
      nullif(btrim(p_query), '') is null
      or strpos(public.search_key(b.name), public.search_key(btrim(p_query))) > 0
      or strpos(public.search_key(b.address), public.search_key(btrim(p_query))) > 0
    )
    and (
      nullif(public.normalize_tag(p_tag), '') is null
      or exists (
        select 1 from public.business_tag t
        where t.business_id = b.id and t.name = public.normalize_tag(p_tag)
      )
    )
  order by public.business_featured(b.id) desc, b.name, b.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.list_business_tags()
returns table (name text, businesses integer)
language sql stable security definer set search_path = ''
as $$
  select t.name, count(*)::int
  from public.business_tag t
  join public.business b on b.id = t.business_id
  where b.listed_in_explore and b.paused_at is null
    and public.business_booking_ready(b.id)
    and public.business_exhibited(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
  group by t.name
  order by count(*) desc, t.name
  limit 30;
$$;
