-- Horarios y cupos: cupo por defecto del comercio, generación idempotente de sesiones
-- concretas a partir de la grilla semanal y cancelación de una sesión puntual con
-- devolución de créditos.
--
-- Generación bajo demanda (no pg_cron): cada cambio en la grilla regenera las próximas
-- semanas por trigger, y las pantallas (agenda del profe, horarios del alumno) llaman a
-- ensure_class_sessions al abrirse para extender el horizonte. Es idempotente, no suma
-- infraestructura y no depende de que la extensión esté habilitada en cada entorno.

-- ---------------------------------------------------------------- cupos
alter table public.business
  add column default_capacity integer not null default 10 check (default_capacity between 1 and 500);
grant update (default_capacity) on public.business to authenticated;

-- capacity nulo = usa el cupo por defecto del comercio (editable por horario si se carga).
alter table public.class_template alter column capacity drop not null;
alter table public.class_template
  add constraint class_template_capacity_range check (capacity is null or capacity <= 500);

-- Una sesión por horario y momento: es lo que vuelve idempotente la generación.
create unique index class_session_template_start_idx on public.class_session (template_id, starts_at)
  where template_id is not null;

-- Las sesiones solo se cancelan por RPC (devuelve créditos); no se borran ni se crean a mano.
revoke insert, update, delete on public.class_session from authenticated;
grant update (title, capacity) on public.class_session to authenticated;

-- ---------------------------------------------------------------- generación
-- Interna: sin permisos para clientes. Crea las sesiones que falten de hoy a p_weeks
-- semanas, en la zona horaria del comercio.
create function public.generate_class_sessions(p_business_id uuid, p_weeks integer default 4)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer;
begin
  insert into public.class_session (business_id, template_id, instructor_id, title,
                                    starts_at, ends_at, capacity)
  select t.business_id, t.id, t.instructor_id, t.title,
         ((d.day + t.start_time) at time zone b.timezone),
         ((d.day + t.start_time) at time zone b.timezone) + make_interval(mins => t.duration_minutes),
         coalesce(t.capacity, b.default_capacity)
  from public.business b
  join public.class_template t on t.business_id = b.id and t.active
  cross join lateral generate_series(0, least(greatest(p_weeks, 1), 12) * 7 - 1) as g(offset_days)
  cross join lateral (select (now() at time zone b.timezone)::date + g.offset_days as day) d
  where b.id = p_business_id
    and extract(dow from d.day) = t.weekday
    and ((d.day + t.start_time) at time zone b.timezone) > now()
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- Para las pantallas: staff o alumno activo del comercio.
create function public.ensure_class_sessions(p_business_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
begin
  if not (public.is_business_staff(p_business_id) or public.is_business_member(p_business_id)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.generate_class_sessions(p_business_id);
end $$;

-- Al tocar la grilla: se quitan las sesiones futuras del horario que nadie reservó y se
-- regeneran con los datos nuevos. Las que ya tienen reservas se conservan (el profe las
-- cancela a mano si hace falta, y ahí se devuelven los créditos).
create function public.class_template_resync()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_template public.class_template;
begin
  if tg_op = 'DELETE' then v_template := old; else v_template := new; end if;
  delete from public.class_session s
  where s.template_id = v_template.id
    and s.starts_at > now()
    and s.status = 'scheduled'
    and not exists (
      select 1 from public.booking bk where bk.session_id = s.id and bk.status <> 'cancelled'
    );
  if tg_op <> 'DELETE' then
    perform public.generate_class_sessions(v_template.business_id);
  end if;
  return v_template;
end $$;

create trigger class_template_resync_trg
  after insert or update or delete on public.class_template
  for each row execute function public.class_template_resync();

-- ---------------------------------------------------------------- cancelar sesión
-- Cancela una clase puntual (feriado). Las reservas vivas se cancelan y a quien había
-- gastado un crédito se le devuelve lo que costó. Devuelve cuántas reservas se cancelaron.
create function public.cancel_class_session(p_session_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.class_session;
  v_booking record;
  v_charged integer;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_session from public.class_session s where s.id = p_session_id for update;
  if not found or not public.is_business_staff(v_session.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_session.status = 'cancelled' then
    raise exception 'session already cancelled' using errcode = 'P0001';
  end if;

  update public.class_session set status = 'cancelled' where id = p_session_id;

  for v_booking in
    select bk.id, bk.user_id from public.booking bk
    where bk.session_id = p_session_id and bk.status in ('pending', 'confirmed')
    for update
  loop
    select coalesce(-sum(l.delta), 0) into v_charged
    from public.credit_ledger l where l.booking_id = v_booking.id;
    if v_charged > 0 then
      insert into public.credit_ledger (business_id, user_id, booking_id, delta, reason, note, created_by)
      values (v_session.business_id, v_booking.user_id, v_booking.id, v_charged, 'cancel_refund',
              'Clase cancelada por el profe', v_uid);
    end if;
    update public.booking set status = 'cancelled', cancelled_at = now() where id = v_booking.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function public.generate_class_sessions(uuid, integer),
  public.ensure_class_sessions(uuid), public.class_template_resync(),
  public.cancel_class_session(uuid) from public, anon, authenticated;
grant execute on function public.ensure_class_sessions(uuid), public.cancel_class_session(uuid)
  to authenticated;
