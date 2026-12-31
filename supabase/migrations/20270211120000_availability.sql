-- Servicios (épica "Turnos por servicio", carta 2/5): cuándo se pueden reservar servicios.
-- Franjas semanales por comercio (ej. viernes 8–9 y 16–20) y excepciones por fecha: un día
-- cerrado o una franja extra. Los horarios libres salen en la carta 3/5 a partir de esto.
--
-- Semana: weekday 0 = domingo … 6 = sábado (igual que class_template). Las horas son locales del
-- comercio; el fin 24:00 vale (una franja hasta la medianoche).

-- ---------------------------------------------------------------- franjas semanales
create table public.availability_window (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  constraint availability_window_range check (end_time > start_time)
);
create index availability_window_business_idx on public.availability_window (business_id, weekday, start_time);

-- ---------------------------------------------------------------- excepciones por fecha
-- 'closed': ese día no se atiende (sin horas). 'extra': una franja más ese día (con horas).
create table public.availability_exception (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('closed', 'extra')),
  start_time time,
  end_time time,
  created_at timestamptz not null default now(),
  constraint availability_exception_shape check (
    (kind = 'closed' and start_time is null and end_time is null)
    or (kind = 'extra' and start_time is not null and end_time is not null and end_time > start_time)
  )
);
create index availability_exception_business_idx on public.availability_exception (business_id, day);
-- Un solo cierre por día.
create unique index availability_exception_closed_idx
  on public.availability_exception (business_id, day) where kind = 'closed';

-- ---------------------------------------------------------------- validaciones de choques
-- Errores (message): overlap (franjas que se pisan), day_closed_conflict (franja extra en un día
-- cerrado, o cierre de un día con franjas extra). Se serializa por comercio para que dos altas
-- simultáneas no se salten el chequeo.
create function public.availability_window_check()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('availability:' || new.business_id::text, 0));
  if exists (
    select 1 from public.availability_window w
    where w.business_id = new.business_id and w.weekday = new.weekday and w.id <> new.id
      and w.start_time < new.end_time and new.start_time < w.end_time
  ) then
    raise exception 'overlap' using errcode = 'P0001';
  end if;
  return new;
end $$;

create function public.availability_exception_check()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('availability:' || new.business_id::text, 0));
  if new.kind = 'closed' then
    if exists (
      select 1 from public.availability_exception e
      where e.business_id = new.business_id and e.day = new.day and e.kind = 'extra' and e.id <> new.id
    ) then
      raise exception 'day_closed_conflict' using errcode = 'P0001';
    end if;
  else
    if exists (
      select 1 from public.availability_exception e
      where e.business_id = new.business_id and e.day = new.day and e.kind = 'closed' and e.id <> new.id
    ) then
      raise exception 'day_closed_conflict' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.availability_exception e
      where e.business_id = new.business_id and e.day = new.day and e.kind = 'extra' and e.id <> new.id
        and e.start_time < new.end_time and new.start_time < e.end_time
    ) then
      raise exception 'overlap' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

revoke all on function public.availability_window_check(), public.availability_exception_check()
  from public, anon, authenticated;
create trigger availability_window_check before insert or update on public.availability_window
  for each row execute function public.availability_window_check();
create trigger availability_exception_check before insert or update on public.availability_exception
  for each row execute function public.availability_exception_check();

-- ---------------------------------------------------------------- RLS
alter table public.availability_window enable row level security;
alter table public.availability_exception enable row level security;
revoke all on public.availability_window, public.availability_exception from anon, authenticated;
grant select, insert, delete on public.availability_window, public.availability_exception to authenticated;
grant update (weekday, start_time, end_time) on public.availability_window to authenticated;
grant update (day, kind, start_time, end_time) on public.availability_exception to authenticated;

-- Solo el staff las ve y las administra; los clientes verán los horarios libres por una función
-- pública (carta 3/5), nunca las franjas crudas.
create policy availability_window_select on public.availability_window for select to authenticated
  using (public.is_business_staff(business_id));
create policy availability_window_insert on public.availability_window for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy availability_window_update on public.availability_window for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
create policy availability_window_delete on public.availability_window for delete to authenticated
  using (public.is_business_staff(business_id));

create policy availability_exception_select on public.availability_exception for select to authenticated
  using (public.is_business_staff(business_id));
create policy availability_exception_insert on public.availability_exception for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy availability_exception_update on public.availability_exception for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
create policy availability_exception_delete on public.availability_exception for delete to authenticated
  using (public.is_business_staff(business_id));

-- ---------------------------------------------------------------- franjas de un día
-- Las franjas en que se atiende un día concreto: si hay un cierre, ninguna; si no, las de la
-- semana más las extra. Interna (la usa la carta de horarios libres): sin permisos para
-- los clientes de la API.
create function public.business_windows_on(p_business_id uuid, p_day date)
returns table (start_time time, end_time time)
language sql stable security invoker set search_path = ''
as $$
  select w.start_time, w.end_time
  from public.availability_window w
  where w.business_id = p_business_id and w.weekday = extract(dow from p_day)::int
    and not exists (
      select 1 from public.availability_exception e
      where e.business_id = p_business_id and e.day = p_day and e.kind = 'closed')
  union all
  select e.start_time, e.end_time
  from public.availability_exception e
  where e.business_id = p_business_id and e.day = p_day and e.kind = 'extra'
  order by 1, 2
$$;
revoke all on function public.business_windows_on(uuid, date) from public, anon, authenticated;

-- ---------------------------------------------------------------- reemplazar las franjas de un día
-- Deja las franjas de un día de la semana exactamente como vienen (inicios y fines en el mismo
-- orden). Es una sola llamada para que un error (choque, horas inválidas) no deje el día a medias.
-- Corre con los permisos de quien llama: la RLS y las validaciones de las tablas siguen valiendo.
create function public.replace_weekday_windows(
  p_business_id uuid, p_weekday integer, p_starts time[], p_ends time[]
)
returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if coalesce(cardinality(p_starts), 0) <> coalesce(cardinality(p_ends), 0) then
    raise exception 'invalid_windows' using errcode = 'P0001';
  end if;
  delete from public.availability_window w
  where w.business_id = p_business_id and w.weekday = p_weekday;
  insert into public.availability_window (business_id, weekday, start_time, end_time)
  select p_business_id, p_weekday, s.start_time, s.end_time
  from unnest(p_starts, p_ends) as s(start_time, end_time);
end $$;
revoke all on function public.replace_weekday_windows(uuid, integer, time[], time[]) from public, anon;
grant execute on function public.replace_weekday_windows(uuid, integer, time[], time[]) to authenticated;
