-- Interruptores de funciones (feature flags) en app_setting: 0 = apagado, 1 = prendido. El primero,
-- 'free_hours', habilita "Horas libres" mientras reservar un servicio todavía no existe (Servicios 4/5).
-- La migración lo deja APAGADO en todos los entornos: dev y local lo prenden aparte
-- (scripts/enable-dev-features.sh y supabase/seed.sql). En producción se prende sin Deploy:
--   update public.app_setting set int_value = 1 where key = 'feature_free_hours';
-- Un interruptor que falta o no se puede leer cuenta como apagado.

insert into public.app_setting (key, int_value) values ('feature_free_hours', 0)
on conflict (key) do nothing;

create function public.is_feature_enabled(p_feature text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select s.int_value = 1 from public.app_setting s where s.key = 'feature_' || p_feature), false)
$$;
-- No es un dato privado: la pantalla lo lee para ofrecer (o no) la opción, también sin sesión.
revoke all on function public.is_feature_enabled(text) from public;
grant execute on function public.is_feature_enabled(text) to anon, authenticated;

-- ---------------------------------------------------------------- alta del comercio
create or replace function public.create_business(
  p_name text,
  p_slug text,
  p_address text default null,
  p_contact_phone text default null,
  p_description text default null,
  p_cancellation_enabled boolean default true,
  p_latitude numeric default null,
  p_longitude numeric default null,
  p_booking_mode text default 'fixed'
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_display_name text;
  v_free_plan uuid;
  v_address text := nullif(btrim(p_address), '');
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_booking_mode not in ('fixed', 'free') then
    raise exception 'invalid_booking_mode' using errcode = 'P0001';
  end if;
  if p_booking_mode = 'free' and not public.is_feature_enabled('free_hours') then
    raise exception 'free_hours_disabled' using errcode = 'P0001';
  end if;
  if public.is_reserved_slug(p_slug) then
    raise exception 'slug reserved' using errcode = 'P0001';
  end if;
  -- v1: un comercio por dueño.
  if exists (select 1 from public.business b where b.owner_id = v_uid) then
    raise exception 'business already exists' using errcode = 'P0001';
  end if;
  select pr.full_name into v_display_name from public.profile pr where pr.user_id = v_uid;
  if v_display_name is null then
    raise exception 'profile required' using errcode = 'P0001';
  end if;
  select p.id into v_free_plan from public.plan p where p.code = 'free';

  insert into public.business (name, slug, owner_id, address, contact_phone, description,
                               cancellation_enabled, latitude, longitude, booking_mode)
  values (btrim(p_name), p_slug, v_uid, v_address, nullif(btrim(p_contact_phone), ''),
          nullif(btrim(p_description), ''), p_cancellation_enabled,
          case when v_address is null then null else p_latitude end,
          case when v_address is null then null else p_longitude end,
          p_booking_mode)
  returning id into v_business_id;

  insert into public.instructor (business_id, user_id, display_name)
  values (v_business_id, v_uid, v_display_name);

  insert into public.subscription (business_id, plan_id) values (v_business_id, v_free_plan);
  return v_business_id;
end $$;

-- ---------------------------------------------------------------- cambio de formato
-- Igual que antes, más: pasar a horas libres exige el interruptor prendido. Volver a horarios
-- fijos siempre se puede, aunque esté apagado.
create or replace function public.set_booking_mode(p_business_id uuid, p_mode text)
returns table (closed_sessions integer, reopened_sessions integer, skipped_sessions integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_current text;
  v_missing text[];
  v_closed integer := 0;
  v_reopened integer := 0;
  v_skipped integer := 0;
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_mode not in ('fixed', 'free') then
    raise exception 'invalid_booking_mode' using errcode = 'P0001';
  end if;
  select b.booking_mode into v_current from public.business b where b.id = p_business_id for update;
  if v_current = p_mode then
    raise exception 'unchanged' using errcode = 'P0001';
  end if;
  if p_mode = 'free' and not public.is_feature_enabled('free_hours') then
    raise exception 'free_hours_disabled' using errcode = 'P0001';
  end if;
  select pv.missing into v_missing from public.preview_booking_mode_change(p_business_id, p_mode) pv;
  if 'services' = any (v_missing) then
    raise exception 'needs_service' using errcode = 'P0001';
  elsif 'windows' = any (v_missing) then
    raise exception 'needs_window' using errcode = 'P0001';
  elsif 'templates' = any (v_missing) then
    raise exception 'needs_template' using errcode = 'P0001';
  end if;

  update public.business set booking_mode = p_mode where id = p_business_id;

  if p_mode = 'free' then
    -- Las clases con anotados siguen en pie; las demás dejan de ofrecerse.
    update public.class_session s set status = 'cancelled', closed_by_mode = true
    where s.business_id = p_business_id and s.status = 'scheduled' and s.starts_at > now()
      and not exists (
        select 1 from public.booking bk where bk.session_id = s.id and bk.status in ('pending', 'confirmed'));
    get diagnostics v_closed = row_count;
  else
    select count(*)::integer into v_skipped from public.class_session s
    where s.business_id = p_business_id and s.closed_by_mode and s.starts_at > now()
      and exists (select 1 from public.service_appointment a
                  where a.business_id = p_business_id and a.status = 'confirmed'
                    and a.starts_at < s.ends_at and s.starts_at < a.blocked_until);
    update public.class_session s set status = 'scheduled', closed_by_mode = false
    where s.business_id = p_business_id and s.closed_by_mode and s.starts_at > now()
      and not exists (select 1 from public.service_appointment a
                      where a.business_id = p_business_id and a.status = 'confirmed'
                        and a.starts_at < s.ends_at and s.starts_at < a.blocked_until);
    get diagnostics v_reopened = row_count;
    -- Las que pisan un turno quedan cerradas: esa fecha no se crea.
    update public.class_session set closed_by_mode = false
    where business_id = p_business_id and closed_by_mode and starts_at > now();
    perform public.generate_class_sessions(p_business_id);
  end if;
  return query select v_closed, v_reopened, v_skipped;
end $$;
