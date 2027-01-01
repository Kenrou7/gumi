-- Vocabulario por comercio (7jiF5TQF). Dos palabras, en dos lugares:
--   * lo que se reserva (clase, sesión, turno…): por actividad (`activity`), porque un mismo
--     comercio puede tener "Clase de yoga" y "Sesión de maderoterapia";
--   * quienes reservan (alumnos, clientes, pacientes…): una por comercio (columnas de `business`).
-- Cada palabra se guarda como singular + plural + género (f/m): el código nunca distingue si
-- vino del menú (`vocabulary_option`) o del texto libre. Por defecto, lo más neutro: "turno" y
-- "clientes". Lo que ya existía queda en "clase" y "alumnos", como se veía.

-- ---------------------------------------------------------------- validación compartida
-- Hasta 20 letras, solo letras y espacios, sin espacios sobrantes en los bordes.
create function public.is_valid_vocab_word(p_word text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_word is not null
    and length(p_word) between 1 and 20
    and p_word ~ '^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+( [A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$'
$$;

-- Los checks la corren con los permisos de quien escribe: no es para anon.
revoke all on function public.is_valid_vocab_word(text) from public, anon;
grant execute on function public.is_valid_vocab_word(text) to authenticated, service_role;

-- ---------------------------------------------------------------- opciones del menú
create table public.vocabulary_option (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bookable', 'booker')),
  singular text not null check (public.is_valid_vocab_word(singular)),
  plural text not null check (public.is_valid_vocab_word(plural)),
  gender text not null check (gender in ('f', 'm')),
  position integer not null default 0,
  unique (kind, singular)
);
alter table public.vocabulary_option enable row level security;
create policy vocabulary_option_read on public.vocabulary_option
  for select to authenticated using (true);
revoke all on public.vocabulary_option from anon, authenticated;
grant select on public.vocabulary_option to authenticated;

insert into public.vocabulary_option (kind, singular, plural, gender, position) values
  ('bookable', 'turno', 'turnos', 'm', 1),
  ('bookable', 'clase', 'clases', 'f', 2),
  ('bookable', 'sesión', 'sesiones', 'f', 3),
  ('bookable', 'consulta', 'consultas', 'f', 4),
  ('booker', 'cliente', 'clientes', 'm', 1),
  ('booker', 'alumno', 'alumnos', 'm', 2),
  ('booker', 'paciente', 'pacientes', 'm', 3);

-- ---------------------------------------------------------------- quienes reservan (comercio)
alter table public.business
  add column booker_singular text not null default 'cliente'
    check (public.is_valid_vocab_word(booker_singular)),
  add column booker_plural text not null default 'clientes'
    check (public.is_valid_vocab_word(booker_plural)),
  add column booker_gender text not null default 'm' check (booker_gender in ('f', 'm'));
-- Los que ya existían se veían con "alumnos".
update public.business set booker_singular = 'alumno', booker_plural = 'alumnos';
grant update (booker_singular, booker_plural, booker_gender) on public.business to authenticated;

-- ---------------------------------------------------------------- lo que se reserva (actividad)
create table public.activity (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  singular text not null check (public.is_valid_vocab_word(singular)),
  plural text not null check (public.is_valid_vocab_word(plural)),
  gender text not null check (gender in ('f', 'm')),
  created_at timestamptz not null default now(),
  unique (business_id, singular, plural, gender),
  unique (id, business_id)
);
alter table public.activity enable row level security;
-- Las escrituras van solo por get_or_create_activity (sin políticas de escritura).
create policy activity_staff_select on public.activity for select to authenticated
  using (public.is_business_staff(business_id));
revoke all on public.activity from anon, authenticated;
grant select on public.activity to authenticated;

alter table public.class_template add column activity_id uuid;
alter table public.class_session add column activity_id uuid;

-- Una actividad "clase" por comercio, para lo que ya estaba cargado.
insert into public.activity (business_id, singular, plural, gender)
select id, 'clase', 'clases', 'f' from public.business;
update public.class_template t set activity_id = a.id
  from public.activity a where a.business_id = t.business_id;
update public.class_session s set activity_id = a.id
  from public.activity a where a.business_id = s.business_id;

alter table public.class_template alter column activity_id set not null;
alter table public.class_session alter column activity_id set not null;
alter table public.class_template add constraint class_template_activity_fk
  foreign key (activity_id, business_id) references public.activity (id, business_id);
alter table public.class_session add constraint class_session_activity_fk
  foreign key (activity_id, business_id) references public.activity (id, business_id);

-- Interna: la actividad por defecto ("turno") del comercio; se crea la primera vez.
create function public.default_activity_id(p_business_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.activity (business_id, singular, plural, gender)
  values (p_business_id, 'turno', 'turnos', 'm')
  on conflict (business_id, singular, plural, gender) do nothing;
  select a.id into v_id from public.activity a
  where a.business_id = p_business_id and a.singular = 'turno'
    and a.plural = 'turnos' and a.gender = 'm';
  return v_id;
end $$;
revoke all on function public.default_activity_id(uuid) from public, anon, authenticated;

-- Quien no elige palabra queda con la neutra; una sesión hereda la de su horario.
create function public.class_template_fill_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.activity_id := coalesce(new.activity_id, public.default_activity_id(new.business_id));
  return new;
end $$;
revoke all on function public.class_template_fill_activity() from public, anon, authenticated;

create function public.class_session_fill_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.activity_id is null and new.template_id is not null then
    select t.activity_id into new.activity_id
    from public.class_template t where t.id = new.template_id;
  end if;
  new.activity_id := coalesce(new.activity_id, public.default_activity_id(new.business_id));
  return new;
end $$;
revoke all on function public.class_session_fill_activity() from public, anon, authenticated;

create trigger class_template_fill_activity before insert on public.class_template
  for each row execute function public.class_template_fill_activity();
create trigger class_session_fill_activity before insert on public.class_session
  for each row execute function public.class_session_fill_activity();

-- Cambiar la palabra de un horario la lleva a sus sesiones futuras (las pasadas quedan como estaban).
create function public.class_template_sync_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.activity_id is distinct from old.activity_id then
    update public.class_session s set activity_id = new.activity_id
    where s.template_id = new.id and s.starts_at > now();
  end if;
  return new;
end $$;
revoke all on function public.class_template_sync_activity() from public, anon, authenticated;
create trigger class_template_sync_activity_trg after update on public.class_template
  for each row execute function public.class_template_sync_activity();

-- La generación copia la palabra del horario a cada sesión.
create or replace function public.generate_class_sessions(p_business_id uuid, p_weeks integer default 4)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_created integer;
begin
  insert into public.class_session (business_id, template_id, instructor_id, title, activity_id,
                                    starts_at, ends_at, capacity)
  select t.business_id, t.id, t.instructor_id, t.title, t.activity_id,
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
    and not exists (
      select 1 from public.class_session moved
      where moved.template_id = t.id
        and moved.original_starts_at = ((d.day + t.start_time) at time zone b.timezone)
    )
    and not exists (
      select 1 from public.class_session_skip skip
      where skip.template_id = t.id and skip.day = d.day
    )
  on conflict do nothing;
  get diagnostics v_created = row_count;
  return v_created;
end $$;

-- ---------------------------------------------------------------- RPC
-- El profe elige (o escribe) la palabra de lo que se reserva: devuelve la actividad existente o
-- la crea. Errores (message): invalid_word.
create function public.get_or_create_activity(
  p_business_id uuid, p_singular text, p_plural text, p_gender text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_singular text := lower(btrim(coalesce(p_singular, '')));
  v_plural text := lower(btrim(coalesce(p_plural, '')));
  v_id uuid;
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.is_valid_vocab_word(v_singular) or not public.is_valid_vocab_word(v_plural)
     or p_gender not in ('f', 'm') then
    raise exception 'invalid_word' using errcode = 'P0001';
  end if;
  insert into public.activity (business_id, singular, plural, gender)
  values (p_business_id, v_singular, v_plural, p_gender)
  on conflict (business_id, singular, plural, gender) do nothing;
  select a.id into v_id from public.activity a
  where a.business_id = p_business_id and a.singular = v_singular
    and a.plural = v_plural and a.gender = p_gender;
  return v_id;
end $$;
revoke all on function public.get_or_create_activity(uuid, text, text, text) from public, anon;
grant execute on function public.get_or_create_activity(uuid, text, text, text) to authenticated;

-- Las palabras de un comercio (no son datos de personas): una fila 'booker' con quienes reservan
-- y una 'activity' por cada actividad. Las ve cualquiera que vea la página del comercio.
create function public.get_business_vocabulary(p_business_id uuid)
returns table (kind text, id uuid, singular text, plural text, gender text)
language sql stable security definer set search_path = ''
as $$
  select 'booker'::text, b.id, b.booker_singular, b.booker_plural, b.booker_gender
  from public.business b where b.id = p_business_id
  union all
  select 'activity'::text, a.id, a.singular, a.plural, a.gender
  from public.activity a where a.business_id = p_business_id
$$;
revoke all on function public.get_business_vocabulary(uuid) from public;
grant execute on function public.get_business_vocabulary(uuid) to anon, authenticated;

-- Lo mismo por slug: la página pública no conoce el id del comercio.
create function public.get_business_vocabulary_by_slug(p_slug text)
returns table (kind text, id uuid, singular text, plural text, gender text)
language sql stable security definer set search_path = ''
as $$
  select v.kind, v.id, v.singular, v.plural, v.gender
  from public.business b
  cross join lateral public.get_business_vocabulary(b.id) v
  where b.slug = p_slug
$$;
revoke all on function public.get_business_vocabulary_by_slug(text) from public;
grant execute on function public.get_business_vocabulary_by_slug(text) to anon, authenticated;
