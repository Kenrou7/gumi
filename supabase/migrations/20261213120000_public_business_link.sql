-- Link/QR del comercio: horarios públicos por slug (sin login para mirar) y alta del
-- alumno como miembro del comercio al reservar.

-- ---------------------------------------------------------------- horarios públicos
-- Próximos 14 días de clases del comercio con lugares libres. Sin sesión se ve lo mismo;
-- con sesión suma si la reserva viva es del que mira. No expone quién reservó.
-- Volátil a propósito: si el horizonte generado se quedó corto (nadie tocó la grilla en
-- semanas) lo extiende; es idempotente y acotado a 4 semanas.
create function public.get_public_schedule(p_slug text)
returns table (
  session_id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  spots_left integer,
  cancelled boolean,
  booked_by_me boolean
)
language plpgsql security definer set search_path = ''
as $$
declare
  v_business_id uuid;
  v_uid uuid := (select auth.uid());
begin
  select b.id into v_business_id from public.business b where b.slug = p_slug;
  if v_business_id is null then
    return;
  end if;

  if not exists (
    select 1 from public.class_session s
    where s.business_id = v_business_id and s.starts_at > now() + interval '14 days'
  ) then
    perform public.generate_class_sessions(v_business_id);
  end if;

  return query
  select s.id, s.title, s.starts_at, s.ends_at, s.capacity,
         greatest(s.capacity - (
           select count(*)::int from public.booking bk
           where bk.session_id = s.id and bk.status in ('pending', 'confirmed', 'attended')
         ), 0),
         s.status = 'cancelled',
         v_uid is not null and exists (
           select 1 from public.booking bk
           where bk.session_id = s.id and bk.user_id = v_uid
             and bk.status in ('pending', 'confirmed')
         )
  from public.class_session s
  where s.business_id = v_business_id
    and s.starts_at > now()
    and s.starts_at <= now() + interval '14 days'
  order by s.starts_at;
end $$;

-- ---------------------------------------------------------------- sumarse al comercio
-- El alumno se vuelve miembro del comercio del link. Idempotente. Respeta el límite de
-- alumnos activos del plan (vive en la tabla plan). El staff no se suma como alumno.
create function public.join_business(p_slug text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_name text;
  v_status public.membership_status;
  v_max integer;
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

  select m.status into v_status from public.membership m
  where m.business_id = v_business_id and m.user_id = v_uid;
  if found then
    if v_status = 'blocked' then
      raise exception 'membership blocked' using errcode = 'P0001';
    end if;
    return v_business_id;
  end if;

  select pr.full_name into v_name from public.profile pr where pr.user_id = v_uid;
  if v_name is null then
    raise exception 'profile required' using errcode = 'P0001';
  end if;

  -- Serializa los alta de un mismo comercio para que el tope no se pase en paralelo.
  perform 1 from public.business b where b.id = v_business_id for update;
  select p.max_active_members into v_max
  from public.subscription sub
  join public.plan p on p.id = sub.plan_id
  where sub.business_id = v_business_id and sub.status = 'active';
  if v_max is not null and (
    select count(*) from public.membership m
    where m.business_id = v_business_id and m.status = 'active'
  ) >= v_max then
    raise exception 'member limit reached' using errcode = 'P0001';
  end if;

  insert into public.membership (business_id, user_id, full_name)
  values (v_business_id, v_uid, v_name);
  return v_business_id;
end $$;

revoke all on function public.get_public_schedule(text), public.join_business(text)
  from public, anon, authenticated;
grant execute on function public.get_public_schedule(text) to anon, authenticated;
grant execute on function public.join_business(text) to authenticated;
