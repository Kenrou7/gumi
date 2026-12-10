-- Reserva con créditos: RPC transaccional book_session, avisos dentro de la app para el
-- profe y job programado que libera reservas pendientes sin respuesta.

-- ---------------------------------------------------------------- avisos al profe
create type public.staff_notification_kind as enum ('pending_booking');

create table public.staff_notification (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  kind public.staff_notification_kind not null,
  booking_id uuid,
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (booking_id, business_id)
    references public.booking (id, business_id) on delete cascade,
  foreign key (session_id, business_id)
    references public.class_session (id, business_id) on delete cascade
);
create index staff_notification_inbox_idx
  on public.staff_notification (business_id, created_at desc);

-- Se crean solo desde RPC; el staff las lee y las marca como leídas.
alter table public.staff_notification enable row level security;
revoke all on public.staff_notification from anon, authenticated;
grant select on public.staff_notification to authenticated;
grant update (read_at) on public.staff_notification to authenticated;
create policy staff_notification_select on public.staff_notification for select to authenticated
  using (public.is_business_staff(business_id));
create policy staff_notification_update on public.staff_notification for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

-- ---------------------------------------------------------------- créditos
-- Pack vigente que vence primero y todavía tiene saldo. Saldo del pack = suma de sus
-- movimientos en el ledger (la carga del pack es un movimiento positivo).
-- Interna: el que llama ya validó permisos y bloqueó la membresía.
create function public.next_usable_pack(p_business_id uuid, p_user_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
  from public.credit_pack p
  where p.business_id = p_business_id and p.user_id = p_user_id and p.expires_at > now()
    and (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) > 0
  order by p.expires_at, p.created_at
  limit 1;
$$;

-- ---------------------------------------------------------------- reservar
-- Reserva un lugar para el alumno logueado. Devuelve la reserva: 'confirmed' si había un
-- crédito vigente (se descuenta 1 del pack que vence primero) o 'pending' si no, en cuyo
-- caso ocupa el lugar y le avisa al profe. Errores (message): session_not_found,
-- not_a_member, session_cancelled, session_past, already_booked, session_full,
-- no_credits_too_late (sin créditos y faltan menos de 2h: no daría tiempo a cargarle un pack).
create function public.book_session(p_session_id uuid)
returns table (booking_id uuid, status public.booking_status)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_member_status public.membership_status;
  v_pack_id uuid;
  v_booking_id uuid;
  v_status public.booking_status;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- El lock de la sesión serializa las reservas de una misma clase: sin sobrecupo.
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;

  -- El lock de la membresía serializa los gastos de crédito del mismo alumno.
  select m.status into v_member_status from public.membership m
  where m.business_id = v_session.business_id and m.user_id = v_uid for update;
  if not found or v_member_status <> 'active' then
    raise exception 'not_a_member' using errcode = '42501';
  end if;

  if v_session.status = 'cancelled' then
    raise exception 'session_cancelled' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.booking bk
    where bk.session_id = p_session_id and bk.user_id = v_uid and bk.status <> 'cancelled'
  ) then
    raise exception 'already_booked' using errcode = 'P0001';
  end if;
  if (select count(*) from public.booking bk
      where bk.session_id = p_session_id and bk.status <> 'cancelled') >= v_session.capacity then
    raise exception 'session_full' using errcode = 'P0001';
  end if;

  v_pack_id := public.next_usable_pack(v_session.business_id, v_uid);
  if v_pack_id is null and v_session.starts_at <= now() + interval '2 hours' then
    raise exception 'no_credits_too_late' using errcode = 'P0001';
  end if;
  v_status := case when v_pack_id is null then 'pending' else 'confirmed' end;

  insert into public.booking (business_id, session_id, user_id, status)
  values (v_session.business_id, p_session_id, v_uid, v_status)
  returning id into v_booking_id;

  if v_pack_id is not null then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
    values (v_session.business_id, v_uid, v_pack_id, v_booking_id, -1, 'booking', v_uid);
  else
    insert into public.staff_notification (business_id, kind, booking_id, user_id, session_id)
    values (v_session.business_id, 'pending_booking', v_booking_id, v_uid, p_session_id);
  end if;

  return query select v_booking_id, v_status;
end $$;

-- ---------------------------------------------------------------- cancelar sesión
-- Igual que antes, pero el reembolso vuelve al mismo pack del que salió el crédito.
create or replace function public.cancel_class_session(p_session_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_booking record;
  v_charged integer;
  v_pack_id uuid;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found or not public.is_business_staff(v_session.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_session.status = 'cancelled' then
    raise exception 'session already cancelled' using errcode = 'P0001';
  end if;

  update public.class_session set status = 'cancelled' where id = p_session_id;

  for v_booking in
    select bk.id, bk.user_id from public.booking bk
    where bk.session_id = p_session_id and bk.status in ('pending', 'confirmed')
    for update
  loop
    select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
      into v_charged, v_pack_id
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
      values (v_session.business_id, v_booking.user_id, v_pack_id, v_booking.id, v_charged,
              'cancel_refund', 'Clase cancelada por el profe', v_uid);
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- ---------------------------------------------------------------- liberar pendientes
-- Reservas pendientes que el profe no resolvió: 2h antes de la clase se cancelan y el
-- lugar vuelve a estar libre (no gastaron crédito, no hay nada que devolver).
create function public.release_stale_pending_bookings()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.booking bk
  set status = 'cancelled', cancelled_at = now()
  from public.class_session s
  where s.id = bk.session_id and bk.status = 'pending'
    and s.starts_at <= now() + interval '2 hours';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.next_usable_pack(uuid, uuid), public.book_session(uuid),
  public.release_stale_pending_bookings() from public, anon, authenticated;
grant execute on function public.book_session(uuid) to authenticated;

-- ---------------------------------------------------------------- job programado
create extension if not exists pg_cron;
select cron.schedule('release-stale-pending-bookings', '*/5 * * * *',
  'select public.release_stale_pending_bookings()');
