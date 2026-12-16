-- Pausar / reactivar el comercio (carta NDvm8Cwg). Un comercio pausado no aparece en Explorar, su
-- página pública deja de verse (salvo para el staff), no admite reservas nuevas y sus reservas
-- futuras se cancelan con reintegro de créditos. Es reversible. Pausado, el profe puede
-- desactivar o eliminar su cuenta: al eliminarla el comercio queda archivado a nombre de un
-- usuario fantasma (el historial de los alumnos se conserva).

alter table public.business add column paused_at timestamptz;
-- paused_at solo cambia por set_business_paused: el update directo del dueño no lo incluye
-- (el grant de update es por columna).

-- ---------------------------------------------------------------- helper: cancelar por comercio
-- Ahora acepta un comercio opcional; sin él, cancela en todos (como antes) para una persona.
-- Con p_business_id y sin persona (null) cancela las de todos los alumnos del comercio.
drop function public.cancel_future_bookings(uuid, text);
create function public.cancel_future_bookings(p_user_id uuid, p_note text, p_business_id uuid default null)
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
    select bk.id, bk.business_id, bk.user_id from public.booking bk
    join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
    where (p_user_id is null or bk.user_id = p_user_id)
      and (p_business_id is null or bk.business_id = p_business_id)
      and bk.status in ('pending', 'confirmed')
      and s.status = 'scheduled' and s.starts_at > now()
    order by s.starts_at, bk.id
    for update of bk
  loop
    select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
      into v_charged, v_pack_id
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
      values (v_booking.business_id, v_booking.user_id, v_pack_id, v_booking.id, v_charged,
              'cancel_refund', p_note, coalesce(p_user_id, (select auth.uid())));
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
revoke all on function public.cancel_future_bookings(uuid, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- pausar / reactivar
-- Solo el dueño. Errores (message): not authenticated y forbidden (quien no es el dueño), ambos 42501.
-- Pausar devuelve cuántas reservas futuras canceló; reactivar devuelve 0. Repetirlo no hace nada.
create function public.set_business_paused(p_business_id uuid, p_paused boolean)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business public.business;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_business from public.business b
  where b.id = p_business_id and b.owner_id = v_uid for update;
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not p_paused then
    update public.business set paused_at = null where id = p_business_id;
    return 0;
  end if;
  if v_business.paused_at is not null then
    return 0;
  end if;
  update public.business set paused_at = now() where id = p_business_id;
  return public.cancel_future_bookings(null, 'Comercio pausado', p_business_id);
end $$;
revoke all on function public.set_business_paused(uuid, boolean) from public, anon;
grant execute on function public.set_business_paused(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- sin reservas nuevas
create function public.forbid_booking_when_paused()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status <> 'cancelled'
     and exists (select 1 from public.business b where b.id = new.business_id and b.paused_at is not null) then
    raise exception 'business_paused' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.forbid_booking_when_paused() from public, anon, authenticated;
create trigger booking_forbid_when_paused before insert on public.booking
  for each row execute function public.forbid_booking_when_paused();

-- ---------------------------------------------------------------- visibilidad
create or replace function public.list_public_businesses(
  p_query text default null, p_limit integer default 20, p_offset integer default 0
)
returns table (
  slug text, name text, description text, address text, upcoming_classes integer, logo_path text
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path
  from public.business b
  where b.listed_in_explore and b.paused_at is null
    and not public.is_business_staff(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
    and (
      nullif(btrim(p_query), '') is null
      or strpos(public.search_key(b.name), public.search_key(btrim(p_query))) > 0
      or strpos(public.search_key(b.address), public.search_key(btrim(p_query))) > 0
    )
  order by b.name, b.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text, is_staff boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.name, b.address, b.contact_phone, b.description, b.logo_path,
         public.is_business_staff(b.id)
  from public.business b
  where b.slug = p_slug and (b.paused_at is null or public.is_business_staff(b.id));
$$;

-- ---------------------------------------------------------------- cuenta del profe
-- Un profe solo queda trabado mientras tenga un comercio activo (sin pausar).
create function public.has_active_business(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.business b
                 where b.owner_id = p_user_id and b.paused_at is null)
      or exists (select 1 from public.instructor i
                 join public.business b on b.id = i.business_id
                 where i.user_id = p_user_id and b.paused_at is null);
$$;
revoke all on function public.has_active_business(uuid) from public, anon, authenticated;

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
  if public.has_active_business(v_uid) then
    raise exception 'teacher_has_business' using errcode = 'P0001';
  end if;

  v_count := public.cancel_future_bookings(v_uid, 'Cuenta desactivada');
  update public.profile set deactivated_at = now() where user_id = v_uid;
  return v_count;
end $$;

-- ---------------------------------------------------------------- eliminar la cuenta
-- Igual que antes, pero un comercio pausado ya no traba: queda archivado a nombre del fantasma
-- (owner_id e instructor son `restrict`, así que hay que pasarlos antes de borrar el usuario real).
create or replace function public.anonymize_user(p_user_id uuid)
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
  if public.has_active_business(p_user_id) then
    raise exception 'teacher_has_business' using errcode = 'P0001';
  end if;

  v_count := public.cancel_future_bookings(p_user_id, 'Cuenta eliminada');

  -- El fantasma: sin mail ni teléfono, y bloqueado para siempre.
  insert into auth.users (id, aud, role, banned_until)
  values (v_ghost, 'authenticated', 'authenticated', 'infinity');
  insert into public.profile (user_id, full_name, anonymized_at)
  values (v_ghost, 'Alumno eliminado', now());

  update public.business set owner_id = v_ghost where owner_id = p_user_id;
  update public.instructor set user_id = v_ghost where user_id = p_user_id;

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
