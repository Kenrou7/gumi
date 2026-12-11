-- Agenda del profe (#32): la lista de la clase muestra los créditos de cada anotado y la
-- agenda trae quién viene a todas las clases de una vez (sin una consulta por clase).

-- La lista pasa a salir por orden de reserva (los últimos son los de sobrecupo) y con saldo.
drop function public.get_session_roster(uuid);
create function public.get_session_roster(p_session_id uuid)
returns table (
  booking_id uuid, user_id uuid, full_name text, status public.booking_status, credits integer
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
  select bk.id, bk.user_id, m.full_name, bk.status,
         (select coalesce(sum(l.delta), 0)
            from public.credit_pack p
            join public.credit_ledger l on l.pack_id = p.id
           where p.business_id = bk.business_id and p.user_id = bk.user_id
             and p.expires_at > now())::integer
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  where bk.session_id = p_session_id and bk.status <> 'cancelled'
  order by bk.created_at, bk.id;
end $$;

-- Anotados vivos de varias clases, en orden de reserva: para las iniciales de la agenda.
create function public.get_sessions_attendees(p_business_id uuid, p_session_ids uuid[])
returns table (session_id uuid, user_id uuid, full_name text, status public.booking_status)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select bk.session_id, bk.user_id, m.full_name, bk.status
  from public.booking bk
  join public.membership m on m.business_id = bk.business_id and m.user_id = bk.user_id
  where bk.business_id = p_business_id
    and bk.session_id = any (p_session_ids)
    and bk.status <> 'cancelled'
  order by bk.session_id, bk.created_at, bk.id;
end $$;

revoke all on function public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[])
  from public, anon, authenticated;
grant execute on function public.get_session_roster(uuid), public.get_sessions_attendees(uuid, uuid[])
  to authenticated;
