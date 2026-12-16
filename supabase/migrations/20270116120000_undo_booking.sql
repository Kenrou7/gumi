-- Deshacer una reserva: durante unos minutos después de reservar, el alumno puede cancelar
-- gratis (libera el lugar y recupera el crédito) aunque esté fuera de la ventana de
-- cancelación o el comercio no permita cancelar. Solo exige que la clase no haya empezado.
-- Los minutos viven en la base (app_setting), no en el código.

create table public.app_setting (
  key text primary key,
  int_value integer not null check (int_value >= 0)
);
-- Sin políticas: el cliente no la lee ni la escribe; solo la usan las funciones security definer.
alter table public.app_setting enable row level security;
revoke all on public.app_setting from anon, authenticated;
insert into public.app_setting (key, int_value) values ('booking_undo_minutes', 15);

create function public.booking_undo_minutes()
returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce((select s.int_value from public.app_setting s where s.key = 'booking_undo_minutes'), 0);
$$;
revoke all on function public.booking_undo_minutes() from public, anon, authenticated;

-- cancel_booking: igual que antes, más la gracia (reserva de hace <= booking_undo_minutes).
create or replace function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_booking public.booking;
  v_session public.class_session;
  v_business public.business;
  v_charged integer;
  v_pack_id uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select s.* into v_session from public.class_session s
  where s.id = (select bk.session_id from public.booking bk where bk.id = p_booking_id)
  for update;
  select * into v_booking from public.booking bk
  where bk.id = p_booking_id and bk.user_id = v_uid for update;
  if v_session.id is null or v_booking.id is null then
    raise exception 'booking_not_found' using errcode = 'P0002';
  end if;
  if v_booking.status not in ('pending', 'confirmed') then
    raise exception 'booking_not_cancellable' using errcode = 'P0001';
  end if;
  if v_session.starts_at <= now() then
    raise exception 'session_past' using errcode = 'P0001';
  end if;

  if v_booking.status = 'confirmed' and v_session.status <> 'cancelled'
     and not (v_session.rescheduled_at is not null and v_session.rescheduled_at > v_booking.created_at)
     and now() > v_booking.created_at + make_interval(mins => public.booking_undo_minutes()) then
    select * into v_business from public.business b where b.id = v_booking.business_id;
    if not v_business.cancellation_enabled then
      raise exception 'cancellation_disabled' using errcode = 'P0001';
    end if;
    if v_session.starts_at < now() + make_interval(hours => v_business.cancellation_hours) then
      raise exception 'cancellation_too_late' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(-sum(l.delta), 0), (array_agg(l.pack_id) filter (where l.delta < 0))[1]
    into v_charged, v_pack_id
  from public.credit_ledger l where l.booking_id = v_booking.id;
  if v_charged > 0 then
    insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, note, created_by)
    values (v_booking.business_id, v_uid, v_pack_id, v_booking.id, v_charged,
            'cancel_refund', 'Cancelada por el alumno', v_uid);
  end if;
  update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
end $$;

-- get_my_bookings: suma undo_deadline (hasta cuándo puede deshacer; null si ya no o no aplica).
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
  instructor_avatar_path text,
  seats integer,
  companion_name text,
  max_seats integer,
  undo_deadline timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select bk.id, s.id, s.title, s.starts_at, s.ends_at, bk.status, s.status = 'cancelled',
         b.name, coalesce(b.address, ''),
         case when b.cancellation_enabled
              then s.starts_at - make_interval(hours => b.cancellation_hours) end,
         i.display_name, ipr.avatar_path, bk.seats, bk.companion_name,
         -- Hasta cuántas personas deja ir el pack que pagó esta reserva (1 si no lo pagó un pack).
         coalesce((select max(p.people_per_class) from public.credit_ledger l
                   join public.credit_pack p on p.id = l.pack_id
                   where l.booking_id = bk.id and l.delta < 0), 1)::integer,
         case when bk.status = 'confirmed'
              then bk.created_at + make_interval(mins => public.booking_undo_minutes()) end
  from public.business b
  join public.booking bk on bk.business_id = b.id
  join public.class_session s on s.id = bk.session_id and s.business_id = b.id
  join public.instructor i on i.id = s.instructor_id and i.business_id = s.business_id
  left join public.profile ipr on ipr.user_id = i.user_id
  where b.slug = p_slug and bk.user_id = (select auth.uid())
  order by s.starts_at desc
  limit 100;
$$;
revoke all on function public.get_my_bookings(text) from public, anon, authenticated;
grant execute on function public.get_my_bookings(text) to authenticated;
