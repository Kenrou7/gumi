-- Foto de perfil. El archivo vive en Storage (bucket "avatars", carpeta = user_id) y el perfil
-- guarda la ruta; cada subida usa un nombre nuevo, así no hay caché vieja que invalidar.
-- El bucket es de lectura pública (las rutas llevan un uuid imposible de adivinar y no hay
-- listado); escribir, cambiar y borrar es solo del dueño de la carpeta.

alter table public.profile
  add column avatar_path text
    check (avatar_path is null or (length(avatar_path) <= 100
      and avatar_path ~ '^[0-9a-f-]{36}/[0-9]+\.jpg$'
      and split_part(avatar_path, '/', 1) = user_id::text));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];

create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ------------------------------------------------ lo que ve el profe: nombre y foto del perfil
-- Si la persona cambió su nombre después de sumarse, el profe ve el actual.
drop function public.get_pending_requests(uuid);
create function public.get_pending_requests(p_business_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, avatar_path text, session_id uuid,
  session_title text, starts_at timestamptz, requested_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select bk.id, bk.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, s.id, s.title,
         s.starts_at, bk.created_at
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  join public.class_session s on s.id = bk.session_id
  where bk.business_id = p_business_id and bk.status = 'pending' and s.starts_at > now()
    and bk.payment_request_id is null
  order by s.starts_at, bk.created_at;
end $$;

drop function public.get_students_overview(uuid);
create function public.get_students_overview(p_business_id uuid)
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
  where m.business_id = p_business_id
  group by m.user_id, m.full_name, pr.full_name, pr.avatar_path, m.status
  order by coalesce(pr.full_name, m.full_name);
end $$;

drop function public.get_session_roster(uuid);
create function public.get_session_roster(p_session_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, avatar_path text, status public.booking_status,
  credits integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_business_id uuid;
begin
  select s.business_id into v_business_id from public.class_session s where s.id = p_session_id;
  if v_business_id is null then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  perform public.assert_staff(v_business_id);
  return query
  select bk.id, bk.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, bk.status,
         (select coalesce(sum(l.delta), 0)
            from public.credit_pack p
            join public.credit_ledger l on l.pack_id = p.id
           where p.business_id = bk.business_id and p.user_id = bk.user_id
             and p.expires_at > now())::integer
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  where bk.session_id = p_session_id and bk.status <> 'cancelled'
  order by bk.created_at, bk.id;
end $$;

drop function public.get_sessions_attendees(uuid, uuid[]);
create function public.get_sessions_attendees(p_business_id uuid, p_session_ids uuid[])
returns table (
  session_id uuid, user_id uuid, full_name text, avatar_path text, status public.booking_status
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select bk.session_id, bk.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, bk.status
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  where bk.business_id = p_business_id
    and bk.session_id = any (p_session_ids)
    and bk.status <> 'cancelled'
  order by bk.session_id, bk.created_at, bk.id;
end $$;

drop function public.get_pending_payment_requests(uuid);
create function public.get_pending_payment_requests(p_business_id uuid)
returns table (
  request_id uuid, user_id uuid, full_name text, avatar_path text, total_ars integer,
  lines jsonb, bookings jsonb, requested_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select r.id, r.user_id, coalesce(pr.full_name, m.full_name), pr.avatar_path, r.total_ars, r.lines,
         (select jsonb_agg(jsonb_build_object('booking_id', bk.id, 'title', s.title, 'starts_at', s.starts_at)
                           order by s.starts_at)
          from public.booking bk join public.class_session s on s.id = bk.session_id
          where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now()),
         r.created_at
  from public.payment_request r
  join public.membership m on m.business_id = r.business_id and m.user_id = r.user_id
  left join public.profile pr on pr.user_id = r.user_id
  where r.business_id = p_business_id and r.status = 'pending'
    and exists (select 1 from public.booking bk join public.class_session s on s.id = bk.session_id
                where bk.payment_request_id = r.id and bk.status = 'pending' and s.starts_at > now())
  order by r.created_at;
end $$;

-- ------------------------------------------------ lo que ve el alumno: foto de quien da la clase
-- Solo se expone la ruta de la foto del profe (ni user_id ni mail ni teléfono).
drop function public.get_public_schedule(text);
create function public.get_public_schedule(p_slug text)
returns table (
  session_id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer,
  spots_left integer,
  cancelled boolean,
  booked_by_me boolean,
  my_booking_status public.booking_status,
  instructor_name text,
  instructor_avatar_path text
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
         mine.status is not null,
         mine.status,
         i.display_name,
         ipr.avatar_path
  from public.class_session s
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  left join public.profile ipr on ipr.user_id = i.user_id
  left join lateral (
    select bk.status from public.booking bk
    where v_uid is not null and bk.session_id = s.id and bk.user_id = v_uid
      and bk.status in ('pending', 'confirmed')
    limit 1
  ) mine on true
  where s.business_id = v_business_id
    and s.starts_at > now()
    and s.starts_at <= now() + interval '14 days'
  order by s.starts_at;
end $$;

drop function public.get_my_bookings(text);
create function public.get_my_bookings(p_slug text)
returns table (
  booking_id uuid,
  session_id uuid,
  title text,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.booking_status,
  session_cancelled boolean,
  business_name text,
  business_address text,
  cancel_deadline timestamptz,
  instructor_name text,
  instructor_avatar_path text
)
language sql stable security definer set search_path = ''
as $$
  select bk.id, s.id, s.title, s.starts_at, s.ends_at, bk.status, s.status = 'cancelled',
         b.name, coalesce(b.address, ''),
         case when b.cancellation_enabled
              then s.starts_at - make_interval(hours => b.cancellation_hours) end,
         i.display_name, ipr.avatar_path
  from public.business b
  join public.booking bk on bk.business_id = b.id
  join public.class_session s on s.id = bk.session_id and s.business_id = b.id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  left join public.profile ipr on ipr.user_id = i.user_id
  where b.slug = p_slug and bk.user_id = (select auth.uid())
  order by s.starts_at desc
  limit 100;
$$;

revoke all on function
  public.get_pending_requests(uuid), public.get_students_overview(uuid),
  public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[]),
  public.get_pending_payment_requests(uuid), public.get_public_schedule(text),
  public.get_my_bookings(text)
  from public, anon, authenticated;
grant execute on function
  public.get_pending_requests(uuid), public.get_students_overview(uuid),
  public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[]),
  public.get_pending_payment_requests(uuid), public.get_my_bookings(text)
  to authenticated;
grant execute on function public.get_public_schedule(text) to anon, authenticated;
