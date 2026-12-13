-- Reportes de problemas y sugerencias de las personas usuarias.
-- Se escriben desde el cliente, pero nadie los lee desde ahí: el dueño de Gumi los ve en el panel de Supabase.
-- Es dato de la persona (user_id), no de un comercio: por eso no lleva business_id.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('problem', 'suggestion')),
  message text not null check (length(btrim(message)) between 1 and 2000),
  contact_ok boolean not null default false,
  -- Pantalla, rol, versión, dispositivo y ancho: lo arma la app y se le muestra a la persona antes de enviar.
  context jsonb not null default '{}'::jsonb check (jsonb_typeof(context) = 'object' and length(context::text) <= 2000),
  created_at timestamptz not null default now()
);

create index feedback_user_created_idx on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
-- Solo insertar: ni leer, ni editar, ni borrar desde el cliente.
grant insert on public.feedback to authenticated;

create policy feedback_insert on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Tope de envíos por persona y por día, para que nadie llene la tabla. Corre como dueño de la tabla
-- porque quien envía no puede leerla para contar.
create function public.feedback_enforce_daily_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  c_daily_limit constant integer := 5;
begin
  if (select count(*) from public.feedback f
      where f.user_id = new.user_id and f.created_at > now() - interval '1 day') >= c_daily_limit then
    raise exception 'feedback_daily_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke all on function public.feedback_enforce_daily_limit() from public, anon, authenticated;

create trigger feedback_daily_limit before insert on public.feedback
  for each row execute function public.feedback_enforce_daily_limit();

-- Derecho de acceso: lo que la persona escribió también va en su descarga.
create or replace function public.export_my_data()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (
      select to_jsonb(p) from (
        select full_name, phone, staff_phone, avatar_path, created_at, deactivated_at
        from public.profile where user_id = v_uid) p),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'status', m.status,
        'name_in_business', m.full_name, 'joined_at', m.created_at) order by m.created_at)
      from public.membership m join public.business b on b.id = m.business_id
      where m.user_id = v_uid), '[]'::jsonb),
    'teaching', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'display_name', i.display_name,
        'since', i.created_at) order by i.created_at)
      from public.instructor i join public.business b on b.id = i.business_id
      where i.user_id = v_uid), '[]'::jsonb),
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'class', s.title,
        'starts_at', s.starts_at, 'status', bk.status, 'booked_at', bk.created_at,
        'cancelled_at', bk.cancelled_at) order by bk.created_at)
      from public.booking bk
      join public.business b on b.id = bk.business_id
      join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
      where bk.user_id = v_uid), '[]'::jsonb),
    'credit_movements', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'delta', l.delta,
        'reason', l.reason, 'note', l.note, 'at', l.created_at) order by l.created_at)
      from public.credit_ledger l join public.business b on b.id = l.business_id
      where l.user_id = v_uid), '[]'::jsonb),
    'payment_requests', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'status', r.status,
        'total_ars', r.total_ars, 'lines', r.lines, 'created_at', r.created_at,
        'resolved_at', r.resolved_at) order by r.created_at)
      from public.payment_request r join public.business b on b.id = r.business_id
      where r.user_id = v_uid), '[]'::jsonb),
    'legal_acceptances', coalesce((
      select jsonb_agg(jsonb_build_object('kind', a.kind, 'version', a.version,
        'accepted_at', a.accepted_at) order by a.accepted_at)
      from public.legal_acceptance a where a.user_id = v_uid), '[]'::jsonb),
    'feedback', coalesce((
      select jsonb_agg(jsonb_build_object('kind', f.kind, 'message', f.message,
        'contact_ok', f.contact_ok, 'context', f.context, 'sent_at', f.created_at) order by f.created_at)
      from public.feedback f where f.user_id = v_uid), '[]'::jsonb)
  );
end $$;
