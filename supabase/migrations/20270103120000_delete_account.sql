-- Eliminar la cuenta con anonimización. El historial del comercio (reservas, créditos, pedidos) se
-- conserva pero pasa a nombre de una "persona eliminada": un usuario fantasma por cada cuenta, sin
-- mail, teléfono ni foto, que no puede ingresar. Después la Edge Function borra el usuario real de
-- auth.users (con la service role), y como ya no queda nada atado a él, no se lleva el historial.

alter table public.profile add column anonymized_at timestamptz;

-- ---------------------------------------------------------------- helper compartido
-- Cancela las reservas futuras vivas de una persona (sin ventana de cancelación) y devuelve lo que
-- costó cada una. Lo usan desactivar y eliminar la cuenta. Devuelve cuántas canceló.
create function public.cancel_future_bookings(p_user_id uuid, p_note text)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_booking record;
  v_charged integer;
  v_pack_id uuid;
  v_count integer := 0;
begin
  for v_booking in
    select bk.id, bk.business_id from public.booking bk
    join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
    where bk.user_id = p_user_id and bk.status in ('pending', 'confirmed')
      and s.status = 'scheduled' and s.starts_at > now()
    order by s.starts_at, bk.id
    for update of bk
  loop
    select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
      into v_charged, v_pack_id
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
      values (v_booking.business_id, p_user_id, v_pack_id, v_booking.id, v_charged,
              'cancel_refund', p_note, p_user_id);
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

create or replace function public.deactivate_my_account()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profile;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_profile from public.profile pr where pr.user_id = v_uid for update;
  if v_profile.user_id is null then
    raise exception 'profile_required' using errcode = 'P0002';
  end if;
  if v_profile.deactivated_at is not null then
    return 0;
  end if;
  if public.my_role() = 'profe' then
    raise exception 'teacher_has_business' using errcode = 'P0001';
  end if;

  v_count := public.cancel_future_bookings(v_uid, 'Cuenta desactivada');
  update public.profile set deactivated_at = now() where user_id = v_uid;
  return v_count;
end $$;

-- ---------------------------------------------------------------- anonimizar
-- Solo la service role (la Edge Function delete-account, que ya verificó quién es la persona).
-- Todo en una transacción. Errores (message): teacher_has_business (un profe con comercio primero
-- tiene que cerrarlo o pausarlo). Si el perfil ya no existe, la cuenta ya estaba anonimizada y no
-- hace nada (así se puede reintentar si falló el borrado en auth.users). Devuelve cuántas reservas
-- futuras canceló.
create function public.anonymize_user(p_user_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_ghost uuid := gen_random_uuid();
  v_count integer;
begin
  perform 1 from public.profile pr where pr.user_id = p_user_id for update;
  if not found then
    return 0;
  end if;
  if exists (select 1 from public.instructor i where i.user_id = p_user_id)
     or exists (select 1 from public.business b where b.owner_id = p_user_id) then
    raise exception 'teacher_has_business' using errcode = 'P0001';
  end if;

  v_count := public.cancel_future_bookings(p_user_id, 'Cuenta eliminada');

  -- El fantasma: sin mail ni teléfono, y bloqueado para siempre.
  insert into auth.users (id, aud, role, banned_until)
  values (v_ghost, 'authenticated', 'authenticated', 'infinity');
  insert into public.profile (user_id, full_name, anonymized_at)
  values (v_ghost, 'Alumno eliminado', now());

  -- La membresía va primero: las demás tablas la referencian con (business_id, user_id).
  insert into public.membership (business_id, user_id, full_name, status, created_at)
  select m.business_id, v_ghost, 'Alumno eliminado', 'blocked', m.created_at
  from public.membership m where m.user_id = p_user_id;

  update public.booking set user_id = v_ghost where user_id = p_user_id;
  update public.credit_pack set user_id = v_ghost where user_id = p_user_id;
  update public.credit_pack set created_by = v_ghost where created_by = p_user_id;
  update public.credit_ledger set user_id = v_ghost where user_id = p_user_id;
  update public.credit_ledger set created_by = v_ghost where created_by = p_user_id;
  update public.payment_request set user_id = v_ghost where user_id = p_user_id;
  update public.staff_notification set user_id = v_ghost where user_id = p_user_id;

  delete from public.membership where user_id = p_user_id;
  delete from public.legal_acceptance where user_id = p_user_id;
  delete from public.profile where user_id = p_user_id;
  return v_count;
end $$;

revoke all on function public.cancel_future_bookings(uuid, text), public.anonymize_user(uuid)
  from public, anon, authenticated;
grant execute on function public.anonymize_user(uuid) to service_role;

-- ---------------------------------------------------------------- oculta para el profe
-- Las personas eliminadas no figuran en la lista de alumnos; su historial (clases, créditos) sí.
create or replace function public.get_students_overview(p_business_id uuid)
returns table (
  user_id uuid, full_name text, avatar_path text, status public.membership_status,
  credits integer, next_expiry timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select m.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, m.status,
         coalesce(sum(pb.balance), 0)::integer,
         min(pb.expires_at) filter (where pb.balance > 0)
  from public.membership m
  left join public.profile pr on pr.user_id = m.user_id
  left join (
    select p.user_id, p.expires_at,
           (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) as balance
    from public.credit_pack p
    where p.business_id = p_business_id and p.expires_at > now()
  ) pb on pb.user_id = m.user_id
  where m.business_id = p_business_id and pr.deactivated_at is null and pr.anonymized_at is null
  group by m.user_id, m.full_name, pr.full_name, pr.avatar_path, m.status
  order by coalesce(pr.full_name, m.full_name);
end $$;
