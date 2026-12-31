-- Servicios (épica "Turnos por servicio", carta 3/5): horarios libres de un servicio en una fecha.
--
-- Regla (Dani, 25/12): sin grilla de horarios. El primer inicio es la apertura de la franja; el
-- siguiente, el fin del turno anterior más la preparación (9:00, 10:20, 11:40… para 60 + 20), y
-- después de cada reserva, su fin más la preparación. El turno entra completo en la franja; la
-- preparación se suma siempre después y puede pasarse del final (franja 8–9, 1 h: 8:00 entra, 8:15 no).
--
-- Los turnos reservados se guardan acá con lo que bloquean: [starts_at, blocked_until), donde
-- blocked_until = fin + preparación vigente al reservar. La carta 4/5 (reservar y cancelar) los
-- escribe y define quién los ve; mientras tanto la API solo los lee (sin escribir).

create table public.service_appointment (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  service_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  blocked_until timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  foreign key (service_id, business_id) references public.service (id, business_id) on delete cascade,
  constraint service_appointment_range check (starts_at < ends_at and ends_at <= blocked_until)
);
create index service_appointment_busy_idx on public.service_appointment (business_id, starts_at)
  where status = 'confirmed';
alter table public.service_appointment enable row level security;
revoke all on public.service_appointment from anon, authenticated;
-- Lectura provisoria hasta la carta 4/5: cada persona ve lo suyo y el staff del comercio la
-- agenda. Ahí se escriben y se cancelan (RPC) y se revisa quién ve la identidad.
grant select on public.service_appointment to authenticated;
create policy service_appointment_select on public.service_appointment for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));

-- ---------------------------------------------------------------- horarios libres
-- Solo devuelve instantes (nada de personas), así que la pueden llamar clientes con o sin sesión.
-- Un servicio inactivo, un comercio pausado o un día sin franjas no tienen horarios.
create function public.get_service_free_starts(p_service_id uuid, p_day date)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_service public.service;
  v_tz text;
  v_prep interval;
  v_dur interval;
  v_win record;
  v_close timestamptz;
  v_cursor timestamptz;
  v_blocked_until timestamptz;
  v_conflict timestamptz;
begin
  select s.* into v_service from public.service s where s.id = p_service_id and s.active;
  if not found then
    return;
  end if;
  select b.timezone, make_interval(mins => b.prep_minutes) into v_tz, v_prep
  from public.business b where b.id = v_service.business_id and b.paused_at is null;
  if not found then
    return;
  end if;
  v_dur := make_interval(mins => v_service.duration_minutes);

  for v_win in select * from public.business_windows_on(v_service.business_id, p_day) loop
    v_cursor := (p_day + v_win.start_time) at time zone v_tz;
    v_close := (p_day + v_win.end_time) at time zone v_tz;
    while v_cursor + v_dur <= v_close loop
      v_blocked_until := v_cursor + v_dur + v_prep;
      select max(a.blocked_until) into v_conflict
      from public.service_appointment a
      where a.business_id = v_service.business_id and a.status = 'confirmed'
        and a.starts_at < v_blocked_until and v_cursor < a.blocked_until;
      if v_conflict is not null then
        v_cursor := v_conflict;  -- el próximo inicio posible es el fin de esa reserva más su preparación
        continue;
      end if;
      if v_cursor > now() then
        starts_at := v_cursor;
        ends_at := v_cursor + v_dur;
        return next;
      end if;
      v_cursor := v_blocked_until;
    end loop;
  end loop;
end $$;
revoke all on function public.get_service_free_starts(uuid, date) from public;
grant execute on function public.get_service_free_starts(uuid, date) to anon, authenticated;
