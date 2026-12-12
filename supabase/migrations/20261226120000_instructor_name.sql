-- El alumno ve quién da cada clase. Solo se expone instructor.display_name: ni user_id ni mail
-- ni teléfono. Cambia el tipo de retorno, así que se recrean las funciones.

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
  instructor_name text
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
         i.display_name
  from public.class_session s
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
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
  instructor_name text
)
language sql stable security definer set search_path = ''
as $$
  select bk.id, s.id, s.title, s.starts_at, s.ends_at, bk.status, s.status = 'cancelled',
         b.name, coalesce(b.address, ''),
         case when b.cancellation_enabled
              then s.starts_at - make_interval(hours => b.cancellation_hours) end,
         i.display_name
  from public.business b
  join public.booking bk on bk.business_id = b.id
  join public.class_session s on s.id = bk.session_id and s.business_id = b.id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  where b.slug = p_slug and bk.user_id = (select auth.uid())
  order by s.starts_at desc
  limit 100;
$$;

revoke all on function public.get_public_schedule(text), public.get_my_bookings(text)
  from public, anon, authenticated;
grant execute on function public.get_public_schedule(text) to anon, authenticated;
grant execute on function public.get_my_bookings(text) to authenticated;
