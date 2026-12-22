-- Avisos 2/2: créditos por vencer, créditos cargados, alumno nuevo y clase llena.
-- Igual que Avisos 1/2: nacen en la base (triggers y un job de pg_cron), nunca desde el cliente.
-- Los días de anticipación del vencimiento viven en app_setting.

alter type public.notification_kind add value 'credits_expiring';  -- alumna: un pack vence pronto
alter type public.notification_kind add value 'credits_granted';   -- alumna: el comercio le cargó créditos
alter type public.notification_kind add value 'new_student';       -- staff: alumna nueva en el comercio
alter type public.notification_kind add value 'class_full';        -- profe de la clase: se llenó (sin nombres)

insert into public.app_setting (key, int_value) values ('credit_expiry_notice_days', 3);

-- ---------------------------------------------------------------- créditos cargados
-- Solo el ajuste manual de otra persona (el profe): comprar o recargar uno mismo no avisa.
-- El motivo (nota) se lo ve solo la alumna que recibe el aviso.
create function public.notify_credits_granted()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.delta > 0 and new.reason = 'manual_adjustment'
     and new.created_by is not null and new.created_by <> new.user_id then
    perform public.create_notification(new.user_id, new.business_id, 'credits_granted', null, null,
      jsonb_build_object('quantity', new.delta, 'note', new.note));
  end if;
  return new;
end $$;
create trigger credit_ledger_notify_granted after insert on public.credit_ledger
  for each row execute function public.notify_credits_granted();

-- ---------------------------------------------------------------- alumno nuevo
-- Va al staff del comercio (dueño y profes). Es una membresía, no asistencia a una clase.
-- El nombre no se copia al aviso: get_my_notifications lo lee de la membresía.
create function public.notify_new_student()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.status <> 'active' then
    return new; -- las membresías "fantasma" de cuentas eliminadas nacen bloqueadas
  end if;
  insert into public.notification (user_id, business_id, kind, data)
  select staff.user_id, new.business_id, 'new_student',
         jsonb_build_object('member_user_id', new.user_id)
  from (
    select b.owner_id as user_id from public.business b where b.id = new.business_id
    union
    select i.user_id from public.instructor i where i.business_id = new.business_id and i.user_id is not null
  ) staff
  where staff.user_id <> new.user_id;
  return new;
end $$;
create trigger membership_notify_new after insert on public.membership
  for each row execute function public.notify_new_student();

-- ---------------------------------------------------------------- clase llena
-- Una vez, al cruzar el cupo (no al sumar de más). Sin nombres: solo la clase.
create function public.notify_class_full()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_session public.class_session;
  v_teacher uuid;
  v_taken integer;
begin
  if new.status = 'cancelled' then
    return new;
  end if;
  select * into v_session from public.class_session s where s.id = new.session_id;
  select coalesce(sum(bk.seats), 0) into v_taken from public.booking bk
  where bk.session_id = new.session_id and bk.status <> 'cancelled';
  if v_taken >= v_session.capacity and v_taken - new.seats < v_session.capacity then
    select i.user_id into v_teacher from public.instructor i
    where i.id = v_session.instructor_id and i.business_id = v_session.business_id;
    if v_teacher is not null then
      perform public.create_notification(v_teacher, new.business_id, 'class_full', new.session_id, null);
    end if;
  end if;
  return new;
end $$;
create trigger booking_notify_full after insert on public.booking
  for each row execute function public.notify_class_full();

-- ---------------------------------------------------------------- créditos por vencer
-- Un solo aviso por pack (se reconoce por data.pack_id). Los días se cuentan en fechas de
-- Argentina: un pack que vence "pasado mañana" avisa ese día aunque la hora UTC ya cambió.
create function public.notify_expiring_credit_packs()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_days integer := coalesce(
    (select s.int_value from public.app_setting s where s.key = 'credit_expiry_notice_days'), 3);
  v_tz constant text := 'America/Argentina/Buenos_Aires';
  v_count integer;
begin
  insert into public.notification (user_id, business_id, kind, data)
  select p.user_id, p.business_id, 'credits_expiring',
         jsonb_build_object('pack_id', p.id, 'expires_at', p.expires_at, 'remaining', bal.remaining)
  from public.credit_pack p
  cross join lateral (
    select coalesce(sum(l.delta), 0)::integer as remaining from public.credit_ledger l where l.pack_id = p.id
  ) bal
  where p.expires_at > now()
    and (p.expires_at at time zone v_tz)::date - (now() at time zone v_tz)::date <= v_days
    and bal.remaining > 0
    and not exists (
      select 1 from public.notification n
      where n.kind = 'credits_expiring' and n.data ->> 'pack_id' = p.id::text
    );
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.notify_credits_granted(), public.notify_new_student(),
  public.notify_class_full(), public.notify_expiring_credit_packs() from public, anon, authenticated;

-- 12:00 UTC = 09:00 en Argentina.
select cron.schedule('notify-expiring-credits', '0 12 * * *', 'select public.notify_expiring_credit_packs()');

-- ---------------------------------------------------------------- lectura
-- (kind::text: un valor de enum recién agregado no se puede usar en su misma transacción.)
-- Igual que antes (incluido esconder los comercios pausados a quien no es staff), más los datos de los avisos nuevos. Nombre de persona: el alumno de una
-- reserva solo en los avisos del profe de la clase; el alumno nuevo solo en los del staff.
drop function public.get_my_notifications(integer);
create function public.get_my_notifications(p_limit integer default 50)
returns table (
  id uuid, kind public.notification_kind, business_id uuid, business_name text,
  session_id uuid, session_title text, session_starts_at timestamptz,
  booking_id uuid, actor_name text, data jsonb, read_at timestamptz, created_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select n.id, n.kind, n.business_id, b.name, n.session_id, s.title, s.starts_at, n.booking_id,
         case
           when n.kind in ('new_request', 'student_cancelled') then p.full_name
           when n.kind::text = 'new_student' then m.full_name
         end,
         n.data, n.read_at, n.created_at
  from public.notification n
  join public.business b on b.id = n.business_id
  left join public.class_session s on s.id = n.session_id
  left join public.booking bk on bk.id = n.booking_id
  left join public.profile p on p.user_id = bk.user_id
  left join public.membership m on n.kind::text = 'new_student' and m.business_id = n.business_id
    and m.user_id::text = n.data ->> 'member_user_id'
  where n.user_id = (select auth.uid())
    and (b.paused_at is null or public.is_business_staff(b.id))
  order by n.created_at desc, n.id
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke all on function public.get_my_notifications(integer) from public, anon, authenticated;
grant execute on function public.get_my_notifications(integer) to authenticated;
