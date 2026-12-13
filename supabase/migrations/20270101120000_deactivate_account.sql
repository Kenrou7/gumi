-- Desactivar la cuenta: una pausa reversible. La persona deja de figurar como alumna activa
-- (el profe no la ve en su lista) y no puede reservar; sus reservas futuras se cancelan sin
-- penalidad y con reintegro de créditos. Al reactivar vuelve todo menos esas reservas.
-- El estado vive en profile.deactivated_at (null = activa) y solo cambia por las RPC de abajo.

alter table public.profile add column deactivated_at timestamptz;

-- El cliente (rol authenticated) no puede tocar el estado a mano: saltearía la cancelación de
-- reservas. Las RPC security definer corren como el dueño de la función, no como authenticated.
create function public.profile_guard_deactivation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and new.deactivated_at is distinct from (case when tg_op = 'UPDATE' then old.deactivated_at end) then
    raise exception 'deactivation_via_rpc_only' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profile_guard_deactivation before insert or update on public.profile
  for each row execute function public.profile_guard_deactivation();

-- Una cuenta desactivada no reserva (la app ni lo ofrece; esto lo exige la base).
create function public.booking_guard_deactivated()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_deactivated_at timestamptz;
begin
  -- for share: espera a una desactivación en curso (que tiene el perfil bloqueado) en vez de
  -- colar una reserva que deactivate_my_account ya no vería.
  select pr.deactivated_at into v_deactivated_at from public.profile pr
  where pr.user_id = new.user_id for share;
  if v_deactivated_at is not null then
    raise exception 'account_deactivated' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger booking_guard_deactivated before insert on public.booking
  for each row execute function public.booking_guard_deactivated();

-- ---------------------------------------------------------------- desactivar
-- Cancela las reservas futuras vivas (sin ventana de cancelación), devuelve lo que costó cada
-- una y marca la cuenta como desactivada, todo en una transacción. Devuelve cuántas reservas
-- canceló. Errores (message): profile_required, teacher_has_business (un profe con comercio
-- primero tiene que pausarlo o cerrarlo). Si ya estaba desactivada no hace nada (devuelve 0).
create function public.deactivate_my_account()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.profile;
  v_booking record;
  v_charged integer;
  v_pack_id uuid;
  v_count integer := 0;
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

  for v_booking in
    select bk.id, bk.business_id from public.booking bk
    join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
    where bk.user_id = v_uid and bk.status in ('pending', 'confirmed')
      and s.status = 'scheduled' and s.starts_at > now()
    order by s.starts_at, bk.id
    for update of bk
  loop
    select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
      into v_charged, v_pack_id
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
      values (v_booking.business_id, v_uid, v_pack_id, v_booking.id, v_charged,
              'cancel_refund', 'Cuenta desactivada', v_uid);
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;

  update public.profile set deactivated_at = now() where user_id = v_uid;
  return v_count;
end $$;

-- ---------------------------------------------------------------- reactivar
create function public.reactivate_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  update public.profile set deactivated_at = null where user_id = v_uid;
end $$;

revoke all on function public.deactivate_my_account(), public.reactivate_my_account(),
  public.booking_guard_deactivated(), public.profile_guard_deactivation()
  from public, anon, authenticated;
grant execute on function public.deactivate_my_account(), public.reactivate_my_account()
  to authenticated;

-- ---------------------------------------------------------------- oculta para el profe
-- La lista de alumnos del profe deja afuera las cuentas desactivadas. Sus reservas futuras ya
-- se cancelaron, así que tampoco aparecen en clases ni solicitudes.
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
  where m.business_id = p_business_id and pr.deactivated_at is null
  group by m.user_id, m.full_name, pr.full_name, pr.avatar_path, m.status
  order by coalesce(pr.full_name, m.full_name);
end $$;
