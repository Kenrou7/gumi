-- Quién asiste a una clase lo ve solo el profe de esa clase (class_session.instructor_id →
-- instructor.user_id). Antes alcanzaba con ser staff del comercio: en v2, con varios profes,
-- uno veía las listas del otro. Sin sesión, alumnos y otros profes ven solo cuántos hay
-- (get_public_schedule ya devuelve solo números y el nombre del profe).

-- ---------------------------------------------------------------- helper
-- security definer para evitar recursión de RLS al leer class_session/instructor.
create function public.is_session_instructor(p_session_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.class_session s
    join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
    where s.id = p_session_id and i.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_session_instructor(uuid) from public, anon;
grant execute on function public.is_session_instructor(uuid) to authenticated;

-- ---------------------------------------------------------------- tablas
-- El alumno ve sus reservas; el profe, las de sus clases.
drop policy booking_select on public.booking;
create policy booking_select on public.booking for select to authenticated
  using (user_id = (select auth.uid()) or public.is_session_instructor(session_id));
-- booking_write era "for all", que también habilita SELECT a todo el staff: se parte en las
-- tres escrituras y queda solo para el profe de la clase (la app escribe por RPC igual).
drop policy booking_write on public.booking;
create policy booking_insert on public.booking for insert to authenticated
  with check (public.is_session_instructor(session_id));
create policy booking_update on public.booking for update to authenticated
  using (public.is_session_instructor(session_id))
  with check (public.is_session_instructor(session_id));
create policy booking_delete on public.booking for delete to authenticated
  using (public.is_session_instructor(session_id));

-- El aviso dice quién pidió lugar en qué clase: solo para el profe de esa clase.
drop policy staff_notification_select on public.staff_notification;
create policy staff_notification_select on public.staff_notification for select to authenticated
  using (public.is_business_staff(business_id) and public.is_session_instructor(session_id));
drop policy staff_notification_update on public.staff_notification;
create policy staff_notification_update on public.staff_notification for update to authenticated
  using (public.is_business_staff(business_id) and public.is_session_instructor(session_id))
  with check (public.is_business_staff(business_id) and public.is_session_instructor(session_id));

-- ---------------------------------------------------------------- consultas del profe
-- Misma firma y mismo retorno: create or replace conserva los permisos.
create or replace function public.get_session_roster(p_session_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, avatar_path text, status public.booking_status,
  credits integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.class_session s where s.id = p_session_id) then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  if not public.is_session_instructor(p_session_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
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

-- Las clases de otro profe del comercio vuelven sin anotados (la agenda muestra solo el número).
create or replace function public.get_sessions_attendees(p_business_id uuid, p_session_ids uuid[])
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
  join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  left join public.profile pr on pr.user_id = bk.user_id
  where bk.business_id = p_business_id
    and bk.session_id = any (p_session_ids)
    and bk.status <> 'cancelled'
    and i.user_id = (select auth.uid())
  order by bk.session_id, bk.created_at, bk.id;
end $$;

-- Solicitudes pendientes solo de las clases propias.
create or replace function public.get_pending_requests(p_business_id uuid)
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
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  where bk.business_id = p_business_id and bk.status = 'pending' and s.starts_at > now()
    and bk.payment_request_id is null
    and i.user_id = (select auth.uid())
  order by s.starts_at, bk.created_at;
end $$;
