-- Avisos dentro de la app (campana). Una sola lista por cuenta (profe, alumna o las dos).
-- Los avisos nacen en la base, en la misma transacción que la acción que los provoca (reservar,
-- aprobar, rechazar, cancelar, mover, liberar): triggers sobre booking y class_session, así
-- cubren todas las RPC (también las futuras) sin reescribirlas ni depender del cliente.
-- staff_notification se queda: la usa Solicitudes para el globito de pendientes.

create type public.notification_kind as enum (
  'booking_confirmed',   -- alumna: se confirmó la reserva
  'payment_rejected',    -- alumna: el profe rechazó el pago
  'booking_released',    -- alumna: se liberó el lugar por no confirmarse a tiempo
  'booking_cancelled',   -- alumna: el comercio canceló su reserva
  'class_cancelled',     -- alumna: el profe canceló la clase
  'class_rescheduled',   -- alumna: la clase cambió de horario
  'new_request',         -- profe de la clase: nueva solicitud / pago a confirmar
  'student_cancelled'    -- profe de la clase: un alumno canceló
);

create table public.notification (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  kind public.notification_kind not null,
  session_id uuid references public.class_session (id) on delete cascade,
  booking_id uuid references public.booking (id) on delete cascade,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notification_inbox_idx on public.notification (user_id, created_at desc);
create index notification_unread_idx on public.notification (user_id) where read_at is null;

-- Cada uno lee solo los suyos; nadie escribe desde el cliente (marcar leído va por RPC).
alter table public.notification enable row level security;
revoke all on public.notification from anon, authenticated;
grant select on public.notification to authenticated;
create policy notification_select on public.notification for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- creación (interna)
create function public.create_notification(
  p_user_id uuid, p_business_id uuid, p_kind public.notification_kind,
  p_session_id uuid, p_booking_id uuid, p_data jsonb default '{}'
)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.notification (user_id, business_id, kind, session_id, booking_id, data)
  values (p_user_id, p_business_id, p_kind, p_session_id, p_booking_id, coalesce(p_data, '{}'));
$$;
revoke all on function public.create_notification(uuid, uuid, public.notification_kind, uuid, uuid, jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------- triggers de reservas
-- El nombre del alumno va solo al profe de esa clase (instructor.user_id de la sesión), nunca
-- al dueño ni a otro staff.
create function public.notify_booking_inserted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_teacher uuid;
begin
  if new.status <> 'pending' then
    return new;
  end if;
  select i.user_id into v_teacher from public.class_session s
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  where s.id = new.session_id;
  if v_teacher is not null and v_teacher <> new.user_id then
    perform public.create_notification(v_teacher, new.business_id, 'new_request', new.session_id, new.id);
  end if;
  return new;
end $$;

create function public.notify_booking_status_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_teacher uuid;
begin
  select * into v_session from public.class_session s where s.id = new.session_id;

  if old.status = 'pending' and new.status = 'confirmed' then
    perform public.create_notification(new.user_id, new.business_id, 'booking_confirmed', new.session_id, new.id);
    return new;
  end if;

  -- Si la clase se canceló o ya pasó, el aviso de la clase (o ninguno) alcanza.
  if new.status <> 'cancelled' or old.status not in ('pending', 'confirmed')
     or v_session.status = 'cancelled' or v_session.starts_at <= now() then
    return new;
  end if;

  if v_uid is not null and v_uid = new.user_id then
    -- La alumna canceló: el profe de la clase se entera (si estaba confirmada).
    if old.status = 'confirmed' then
      select i.user_id into v_teacher from public.instructor i
      where i.id = v_session.instructor_id and i.business_id = v_session.business_id;
      if v_teacher is not null and v_teacher <> new.user_id then
        perform public.create_notification(v_teacher, new.business_id, 'student_cancelled',
          new.session_id, new.id,
          jsonb_build_object('undone', now() <= old.created_at + make_interval(mins => public.booking_undo_minutes())));
      end if;
    end if;
  elsif old.status = 'pending' then
    -- Sin usuario = el job que libera lugares; con usuario = el profe rechazó el pago.
    perform public.create_notification(new.user_id, new.business_id,
      case when v_uid is null then 'booking_released' else 'payment_rejected' end::public.notification_kind,
      new.session_id, new.id);
  else
    perform public.create_notification(new.user_id, new.business_id, 'booking_cancelled', new.session_id, new.id);
  end if;
  return new;
end $$;

create trigger booking_notify_inserted after insert on public.booking
  for each row execute function public.notify_booking_inserted();
create trigger booking_notify_status after update of status on public.booking
  for each row when (old.status is distinct from new.status)
  execute function public.notify_booking_status_changed();

-- ---------------------------------------------------------------- triggers de clases
-- cancel_class_session y reschedule_class_session actualizan la clase antes de tocar las
-- reservas, así que acá todavía se ven las reservas vivas.
create function public.notify_session_changed()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_kind public.notification_kind;
  v_data jsonb := '{}';
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    v_kind := 'class_cancelled';
  elsif new.status = 'scheduled' and new.starts_at <> old.starts_at then
    v_kind := 'class_rescheduled';
    v_data := jsonb_build_object('previous_starts_at', old.starts_at);
  else
    return new;
  end if;
  insert into public.notification (user_id, business_id, kind, session_id, booking_id, data)
  select bk.user_id, bk.business_id, v_kind, new.id, bk.id, v_data
  from public.booking bk
  where bk.session_id = new.id and bk.status in ('pending', 'confirmed');
  return new;
end $$;

create trigger class_session_notify after update of status, starts_at on public.class_session
  for each row execute function public.notify_session_changed();

-- Las funciones de trigger no se llaman a mano.
revoke all on function public.notify_booking_inserted(), public.notify_booking_status_changed(),
  public.notify_session_changed() from public, anon, authenticated;

-- ---------------------------------------------------------------- lectura y marcado
create function public.get_my_notifications(p_limit integer default 50)
returns table (
  id uuid, kind public.notification_kind, business_id uuid, business_name text,
  session_id uuid, session_title text, session_starts_at timestamptz,
  booking_id uuid, actor_name text, data jsonb, read_at timestamptz, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.kind, n.business_id, b.name, n.session_id, s.title, s.starts_at, n.booking_id,
         -- Solo los avisos al profe de la clase llevan nombre de alumno.
         case when n.kind in ('new_request', 'student_cancelled') then p.full_name end,
         n.data, n.read_at, n.created_at
  from public.notification n
  join public.business b on b.id = n.business_id
  left join public.class_session s on s.id = n.session_id
  left join public.booking bk on bk.id = n.booking_id
  left join public.profile p on p.user_id = bk.user_id
  where n.user_id = (select auth.uid())
  order by n.created_at desc, n.id
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

create function public.get_unread_notification_count()
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.notification n
  where n.user_id = (select auth.uid()) and n.read_at is null;
$$;

create function public.mark_notification_read(p_notification_id uuid)
returns void
language sql security definer set search_path = ''
as $$
  update public.notification set read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = (select auth.uid());
$$;

create function public.mark_all_notifications_read()
returns void
language sql security definer set search_path = ''
as $$
  update public.notification set read_at = now()
  where user_id = (select auth.uid()) and read_at is null;
$$;

revoke all on function public.get_my_notifications(integer), public.get_unread_notification_count(),
  public.mark_notification_read(uuid), public.mark_all_notifications_read() from public, anon, authenticated;
grant execute on function public.get_my_notifications(integer), public.get_unread_notification_count(),
  public.mark_notification_read(uuid), public.mark_all_notifications_read() to authenticated;

-- ---------------------------------------------------------------- retención
create function public.purge_old_notifications()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.notification where created_at < now() - interval '90 days';
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.purge_old_notifications() from public, anon, authenticated;
select cron.schedule('purge-old-notifications', '17 3 * * *', 'select public.purge_old_notifications()');
