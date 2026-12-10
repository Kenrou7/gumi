-- Vista del alumno: el horario público distingue reserva confirmada de pendiente y hay una
-- consulta del saldo de créditos vigentes en el comercio.

-- Se agrega my_booking_status (cambia el tipo de retorno: hay que recrear la función).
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
  my_booking_status public.booking_status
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
         mine.status
  from public.class_session s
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

-- Créditos vigentes del alumno logueado en el comercio (0 sin sesión o sin membresía).
create function public.get_my_credits(p_slug text)
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(l.delta), 0)::integer
  from public.business b
  join public.credit_pack p on p.business_id = b.id
  join public.credit_ledger l on l.pack_id = p.id
  where b.slug = p_slug and p.user_id = (select auth.uid()) and p.expires_at > now();
$$;

revoke all on function public.get_public_schedule(text), public.get_my_credits(text)
  from public, anon, authenticated;
grant execute on function public.get_public_schedule(text) to anon, authenticated;
grant execute on function public.get_my_credits(text) to authenticated;
