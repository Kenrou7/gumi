-- Avisos con web push (carta E46VHMVg): los de la campana llegan al instante al dispositivo y cada
-- reserva confirmada manda un recordatorio 30 minutos antes.
--
-- Cómo viaja un aviso: la base lo anota (notification, o una reserva por recordar) → avisa a la Edge
-- Function `send-push` con pg_net → la función pide el lote con `claim_push_batch` (solo service_role),
-- lo manda por el canal de cada suscripción y borra las vencidas. `channel` deja lugar para el push
-- nativo de las apps (token de dispositivo en `endpoint`) sin tocar nada de lo de acá.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------- suscripciones (una por dispositivo)
create table public.push_subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null default 'web' check (channel in ('web')),
  -- web: la URL del servicio de push del navegador; nativo (más adelante): el token del dispositivo.
  endpoint text not null unique check (char_length(endpoint) between 10 and 2048),
  p256dh text check (char_length(p256dh) <= 256),
  auth text check (char_length(auth) <= 128),
  created_at timestamptz not null default now(),
  constraint push_subscription_web_keys check (channel <> 'web' or (p256dh is not null and auth is not null))
);
create index push_subscription_user_idx on public.push_subscription (user_id);

-- Cada persona ve y borra solo las suyas; guardar va por RPC (el endpoint es único y puede cambiar
-- de cuenta si dos personas comparten el navegador).
alter table public.push_subscription enable row level security;
revoke all on public.push_subscription from anon, authenticated;
grant select, delete on public.push_subscription to authenticated;
create policy push_subscription_select on public.push_subscription for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_subscription_delete on public.push_subscription for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.push_subscription to service_role;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  insert into public.push_subscription (user_id, endpoint, p256dh, auth)
  values (v_uid, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- Tope por cuenta: se van los dispositivos más viejos (suelen ser navegadores que ya no se usan).
  delete from public.push_subscription ps
  where ps.user_id = v_uid and ps.id in (
    select id from public.push_subscription where user_id = v_uid
    order by created_at desc offset 10);
end $$;
revoke all on function public.save_push_subscription(text, text, text) from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ---------------------------------------------------------------- qué falta mandar
alter table public.notification add column push_sent_at timestamptz;
-- Lo que ya existe no se manda: solo los avisos nuevos.
update public.notification set push_sent_at = now();
create index notification_push_pending_idx on public.notification (created_at) where push_sent_at is null;

-- Para qué horario ya se mandó el recordatorio: si la clase se mueve, vuelve a tocar (con la hora nueva).
alter table public.booking add column reminded_for timestamptz;

-- Un aviso viejo ya no sirve como push (el dispositivo estuvo apagado, o el envío falló).
create function public.push_notification_window() returns interval
language sql immutable as $$ select interval '15 minutes' $$;
create function public.push_reminder_lead() returns interval
language sql immutable as $$ select interval '30 minutes' $$;
revoke all on function public.push_notification_window(), public.push_reminder_lead()
  from public, anon, authenticated;

-- ---------------------------------------------------------------- aviso a la Edge Function
-- El Deploy guarda acá la URL de `send-push` del proyecto (scripts/configure-push.sh). Sin fila no
-- se manda nada (por ejemplo en local y en los tests de la base).
create table public.push_config (
  singleton boolean primary key default true check (singleton),
  drain_url text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

create function public.request_push_drain()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_url text;
begin
  select drain_url into v_url from public.push_config;
  if v_url is null then
    return;
  end if;
  -- Asincrónico: sale cuando la transacción se confirma y no frena a quien la hizo.
  perform net.http_post(url := v_url, body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 5000);
end $$;
revoke all on function public.request_push_drain() from public, anon, authenticated;

-- ¿Hay algo para mandar a alguien con dispositivos activados?
create function public.push_has_pending()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.notification n
    where n.push_sent_at is null and n.read_at is null
      and n.created_at > now() - public.push_notification_window()
      and exists (select 1 from public.push_subscription s where s.user_id = n.user_id)
  ) or exists (
    select 1 from public.booking bk
    join public.class_session cs on cs.id = bk.session_id
    where bk.status = 'confirmed' and cs.status = 'scheduled'
      and cs.starts_at > now() and cs.starts_at <= now() + public.push_reminder_lead()
      and bk.reminded_for is distinct from cs.starts_at
      and exists (select 1 from public.push_subscription s where s.user_id = bk.user_id)
  );
$$;
revoke all on function public.push_has_pending() from public, anon, authenticated;

-- Al instante: cada tanda de avisos nuevos despierta a la función (si alguien tiene push).
create function public.notify_push_on_notifications()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from new_rows r join public.push_subscription s on s.user_id = r.user_id) then
    perform public.request_push_drain();
  end if;
  return null;
end $$;
create trigger notification_push after insert on public.notification
  referencing new table as new_rows for each statement
  execute function public.notify_push_on_notifications();
revoke all on function public.notify_push_on_notifications() from public, anon, authenticated;

-- Cada minuto: recordatorios que ya tocan y avisos que no salieron en el momento.
create function public.push_tick()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.push_has_pending() then
    perform public.request_push_drain();
  end if;
end $$;
revoke all on function public.push_tick() from public, anon, authenticated;
select cron.schedule('push-tick', '* * * * *', 'select public.push_tick()');

-- ---------------------------------------------------------------- el lote (solo la Edge Function)
-- Marca lo que devuelve como enviado en la misma transacción: dos corridas a la vez nunca mandan lo
-- mismo (cada aviso, como mucho una vez). Devuelve una fila por dispositivo. Los datos son los mismos
-- que ve la campana: el nombre de la persona solo en los avisos del profe, nunca otro.
create function public.claim_push_batch(p_limit integer default 200)
returns table (
  item_id uuid, kind text, channel text, endpoint text, p256dh text, auth text,
  business_name text, session_title text, session_starts_at timestamptz,
  actor_name text, data jsonb
)
language plpgsql security definer set search_path = ''
as $$
begin
  return query
  with due as (
    select n.id from public.notification n
    where n.push_sent_at is null and n.read_at is null
      and n.created_at > now() - public.push_notification_window()
    order by n.created_at limit least(greatest(coalesce(p_limit, 200), 1), 500)
    for update skip locked
  ), claimed as (
    update public.notification n set push_sent_at = now() from due where n.id = due.id
    returning n.*
  )
  select n.id, n.kind::text, s.channel, s.endpoint, s.p256dh, s.auth, b.name, cs.title, cs.starts_at,
         case
           when n.kind in ('new_request', 'student_cancelled') then p.full_name
           when n.kind::text = 'new_student' then m.full_name
         end,
         n.data
  from claimed n
  join public.business b on b.id = n.business_id
  join public.push_subscription s on s.user_id = n.user_id
  left join public.class_session cs on cs.id = n.session_id
  left join public.booking bk on bk.id = n.booking_id
  left join public.profile p on p.user_id = bk.user_id
  left join public.membership m on n.kind::text = 'new_student' and m.business_id = n.business_id
    and m.user_id::text = n.data ->> 'member_user_id'
  where not exists (select 1 from public.profile me where me.user_id = n.user_id and me.deactivated_at is not null)
    and (b.paused_at is null or b.owner_id = n.user_id
         or exists (select 1 from public.instructor i where i.business_id = b.id and i.user_id = n.user_id));

  -- Recordatorios: reservas confirmadas de clases que empiezan en menos de 30 minutos y todavía no
  -- avisadas para ese horario. Si se canceló no entra; si se movió, `reminded_for` ya no coincide y
  -- avisa con la hora nueva. Una reserva hecha con menos de 30 minutos de margen no avisa de nuevo.
  return query
  with due as (
    select bk.id from public.booking bk
    join public.class_session cs on cs.id = bk.session_id
    where bk.status = 'confirmed' and cs.status = 'scheduled'
      and cs.starts_at > now() and cs.starts_at <= now() + public.push_reminder_lead()
      and bk.reminded_for is distinct from cs.starts_at
      and bk.created_at <= cs.starts_at - public.push_reminder_lead()
    order by cs.starts_at limit least(greatest(coalesce(p_limit, 200), 1), 500)
    for update of bk skip locked
  ), claimed as (
    update public.booking bk set reminded_for = cs.starts_at
    from due, public.class_session cs
    where bk.id = due.id and cs.id = bk.session_id
    returning bk.id, bk.user_id, bk.business_id, bk.session_id
  )
  select c.id, 'class_reminder'::text, s.channel, s.endpoint, s.p256dh, s.auth, b.name, cs.title, cs.starts_at,
         null::text, '{}'::jsonb
  from claimed c
  join public.business b on b.id = c.business_id
  join public.class_session cs on cs.id = c.session_id
  join public.push_subscription s on s.user_id = c.user_id
  where not exists (select 1 from public.profile me where me.user_id = c.user_id and me.deactivated_at is not null);

  -- Reservas hechas con poco margen: no se les avisa (ya saben), pero se marcan para no reintentar.
  update public.booking bk set reminded_for = cs.starts_at
  from public.class_session cs
  where cs.id = bk.session_id and bk.status = 'confirmed' and cs.status = 'scheduled'
    and cs.starts_at > now() and cs.starts_at <= now() + public.push_reminder_lead()
    and bk.reminded_for is distinct from cs.starts_at
    and bk.created_at > cs.starts_at - public.push_reminder_lead();
end $$;
revoke all on function public.claim_push_batch(integer) from public, anon, authenticated;
grant execute on function public.claim_push_batch(integer) to service_role;

-- La función borra las suscripciones que el servicio de push rechazó como vencidas (404 / 410).
create function public.delete_push_subscriptions(p_endpoints text[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.push_subscription where endpoint = any (coalesce(p_endpoints, '{}'));
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.delete_push_subscriptions(text[]) from public, anon, authenticated;
grant execute on function public.delete_push_subscriptions(text[]) to service_role;

-- La política de privacidad suma los avisos con push en el navegador (versión nueva del texto).
insert into public.legal_current_version (kind, version) values ('privacy', '2026-12-30')
on conflict (kind) do update set version = excluded.version;
