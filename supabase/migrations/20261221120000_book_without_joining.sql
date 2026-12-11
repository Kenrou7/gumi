-- Reservar ya no exige "sumarse" antes: book_session da de alta la membresía del alumno
-- en la misma transacción. La lógica de alta vive en ensure_student_membership, que
-- comparte con join_business.

-- ---------------------------------------------------------------- alta de alumno
-- Deja al usuario logueado como alumno activo del comercio, creando la membresía si no
-- existe. Respeta el límite de alumnos activos del plan (vive en la tabla plan).
-- Errores (message): staff_cannot_book (el staff no es alumno de su comercio),
-- membership_blocked, profile_required, member_limit_reached.
-- Interna: el que llama ya validó que hay sesión.
create function public.ensure_student_membership(p_business_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_status public.membership_status;
  v_name text;
  v_max integer;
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
  -- "no key update" no choca con el key share que toman los FK al insertar reservas.
  perform 1 from public.business b where b.id = p_business_id for no key update;
  select p.max_active_members into v_max
  from public.subscription sub
  join public.plan p on p.id = sub.plan_id
  where sub.business_id = p_business_id and sub.status = 'active';
  if v_max is not null and (
    select count(*) from public.membership m
    where m.business_id = p_business_id and m.status = 'active'
  ) >= v_max then
    raise exception 'member_limit_reached' using errcode = 'P0001';
  end if;

  -- on conflict: dos reservas en paralelo del mismo alumno nuevo no chocan.
  insert into public.membership (business_id, user_id, full_name)
  values (p_business_id, v_uid, v_name)
  on conflict (business_id, user_id) do nothing;
end $$;

-- ---------------------------------------------------------------- sumarse al comercio
-- Igual que antes (idempotente, el staff no se suma), con la lógica de alta compartida.
create or replace function public.join_business(p_slug text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select b.id into v_business_id from public.business b where b.slug = p_slug;
  if v_business_id is null then
    raise exception 'business not found' using errcode = 'P0002';
  end if;
  if public.is_business_staff(v_business_id) then
    return v_business_id;
  end if;
  perform public.ensure_student_membership(v_business_id);
  return v_business_id;
end $$;

-- ---------------------------------------------------------------- reservar
-- Igual que antes, pero sin membresía previa: reservar suma al alumno al comercio.
-- Errores (message): session_not_found, staff_cannot_book, membership_blocked,
-- profile_required, member_limit_reached, session_cancelled, session_past, already_booked,
-- session_full, no_credits_too_late. Cualquier error deshace también el alta.
create or replace function public.book_session(p_session_id uuid)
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

  perform public.ensure_student_membership(v_session.business_id);
  -- El lock de la membresía serializa los gastos de crédito del mismo alumno. Se vuelve a
  -- mirar el estado: el profe pudo bloquearlo entre el alta y el lock.
  select m.status into v_member_status from public.membership m
  where m.business_id = v_session.business_id and m.user_id = v_uid for update;
  if v_member_status is distinct from 'active' then
    raise exception 'membership_blocked' using errcode = 'P0001';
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

revoke all on function public.ensure_student_membership(uuid) from public, anon, authenticated;
