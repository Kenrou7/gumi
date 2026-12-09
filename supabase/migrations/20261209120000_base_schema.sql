-- Esquema base de Gumi: multi-tenant (business_id en toda fila de negocio) y
-- multi-profe desde el día 1. Las escrituras de cupos/créditos del alumno irán
-- por RPC transaccionales (cartas siguientes); acá solo el profe escribe directo.

-- ---------------------------------------------------------------- tipos
create type public.membership_status as enum ('active', 'blocked');
create type public.session_status as enum ('scheduled', 'cancelled');
create type public.booking_status as enum (
  'pending', 'confirmed', 'cancelled', 'attended', 'no_show'
);
create type public.ledger_reason as enum (
  'pack_load', 'booking', 'cancel_refund', 'late_cancel', 'manual_adjustment', 'expiration'
);

-- ---------------------------------------------------------------- tablas
create table public.business (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  owner_id uuid not null references auth.users (id) on delete restrict,
  timezone text not null default 'America/Argentina/Buenos_Aires',
  created_at timestamptz not null default now()
);

-- Profes (staff) de un comercio. El dueño también tiene su fila.
create table public.instructor (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (length(btrim(display_name)) > 0),
  created_at timestamptz not null default now(),
  unique (business_id, user_id),
  unique (id, business_id)
);

-- Alumno de un comercio.
create table public.membership (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) > 0),
  status public.membership_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table public.class_template (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  instructor_id uuid not null,
  title text not null check (length(btrim(title)) > 0),
  weekday smallint not null check (weekday between 0 and 6), -- 0 = domingo
  start_time time not null,
  duration_minutes integer not null check (duration_minutes > 0),
  capacity integer not null check (capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, business_id),
  foreign key (instructor_id, business_id)
    references public.instructor (id, business_id) on delete restrict
);

create table public.class_session (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  template_id uuid,
  instructor_id uuid not null,
  title text not null check (length(btrim(title)) > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  capacity integer not null check (capacity > 0),
  status public.session_status not null default 'scheduled',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (id, business_id),
  foreign key (template_id, business_id)
    references public.class_template (id, business_id) on delete set null (template_id),
  foreign key (instructor_id, business_id)
    references public.instructor (id, business_id) on delete restrict
);
create index class_session_business_starts_idx on public.class_session (business_id, starts_at);

create table public.booking (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  session_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  status public.booking_status not null default 'pending',
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  unique (id, business_id),
  foreign key (session_id, business_id)
    references public.class_session (id, business_id) on delete cascade,
  foreign key (business_id, user_id)
    references public.membership (business_id, user_id) on delete cascade
);
-- Una sola reserva viva por alumno y clase.
create unique index booking_one_active_idx on public.booking (session_id, user_id)
  where status <> 'cancelled';
create index booking_user_idx on public.booking (user_id);

create table public.credit_pack (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  user_id uuid not null,
  quantity integer not null check (quantity > 0),
  expires_at timestamptz not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, business_id),
  foreign key (business_id, user_id)
    references public.membership (business_id, user_id) on delete cascade
);
create index credit_pack_user_idx on public.credit_pack (user_id);

-- Libro de movimientos (solo se agrega, nunca se edita). Saldo = suma de delta.
create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  user_id uuid not null,
  pack_id uuid,
  booking_id uuid,
  delta integer not null check (delta <> 0),
  reason public.ledger_reason not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (business_id, user_id)
    references public.membership (business_id, user_id) on delete cascade,
  foreign key (pack_id, business_id)
    references public.credit_pack (id, business_id) on delete set null (pack_id),
  foreign key (booking_id, business_id)
    references public.booking (id, business_id) on delete set null (booking_id)
);
create index credit_ledger_user_idx on public.credit_ledger (business_id, user_id);

-- ---------------------------------------------------------------- helpers RLS
-- security definer para evitar recursión de RLS al consultar instructor/membership.
create function public.is_business_staff(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.instructor i
    where i.business_id = p_business_id and i.user_id = (select auth.uid())
  ) or exists (
    select 1 from public.business b
    where b.id = p_business_id and b.owner_id = (select auth.uid())
  );
$$;

create function public.is_business_member(p_business_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.membership m
    where m.business_id = p_business_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

revoke all on function public.is_business_staff(uuid), public.is_business_member(uuid)
  from public, anon;
grant execute on function public.is_business_staff(uuid), public.is_business_member(uuid)
  to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.business enable row level security;
alter table public.instructor enable row level security;
alter table public.membership enable row level security;
alter table public.class_template enable row level security;
alter table public.class_session enable row level security;
alter table public.booking enable row level security;
alter table public.credit_pack enable row level security;
alter table public.credit_ledger enable row level security;

-- Sin sesión no se ve ni se toca nada; el alumno nunca escribe directo.
revoke all on all tables in schema public from anon;
revoke insert, update, delete on all tables in schema public from authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.business, public.instructor, public.membership,
  public.class_template, public.class_session, public.booking
  to authenticated;
grant insert, update on public.credit_pack to authenticated;
grant insert on public.credit_ledger to authenticated; -- libro de solo-agregar

-- business: el dueño y el staff ven y editan; los alumnos ven sus comercios.
create policy business_select on public.business for select to authenticated
  using (public.is_business_staff(id) or public.is_business_member(id));
create policy business_insert on public.business for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy business_update on public.business for update to authenticated
  using (public.is_business_staff(id)) with check (public.is_business_staff(id));
create policy business_delete on public.business for delete to authenticated
  using (owner_id = (select auth.uid()));

-- instructor: el staff ve todo; los alumnos ven los profes de sus comercios.
-- El dueño puede darse de alta a sí mismo como primer profe.
create policy instructor_select on public.instructor for select to authenticated
  using (public.is_business_staff(business_id) or public.is_business_member(business_id));
create policy instructor_insert on public.instructor for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy instructor_update on public.instructor for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
create policy instructor_delete on public.instructor for delete to authenticated
  using (public.is_business_staff(business_id));

-- membership: el alumno ve la suya; el staff ve y gestiona las de su comercio.
create policy membership_select on public.membership for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));
create policy membership_insert on public.membership for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy membership_update on public.membership for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
create policy membership_delete on public.membership for delete to authenticated
  using (public.is_business_staff(business_id));

-- horarios y clases: públicos para los alumnos del comercio.
create policy class_template_select on public.class_template for select to authenticated
  using (public.is_business_staff(business_id) or public.is_business_member(business_id));
create policy class_template_write on public.class_template for all to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

create policy class_session_select on public.class_session for select to authenticated
  using (public.is_business_staff(business_id) or public.is_business_member(business_id));
create policy class_session_write on public.class_session for all to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

-- booking: el alumno ve las suyas (reservar/cancelar va por RPC); el staff gestiona.
create policy booking_select on public.booking for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));
create policy booking_write on public.booking for all to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

-- créditos: el alumno ve los suyos; solo el staff carga packs y ajustes.
create policy credit_pack_select on public.credit_pack for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));
create policy credit_pack_insert on public.credit_pack for insert to authenticated
  with check (public.is_business_staff(business_id) and created_by = (select auth.uid()));
create policy credit_pack_update on public.credit_pack for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

create policy credit_ledger_select on public.credit_ledger for select to authenticated
  using (user_id = (select auth.uid()) or public.is_business_staff(business_id));
create policy credit_ledger_insert on public.credit_ledger for insert to authenticated
  with check (public.is_business_staff(business_id) and created_by = (select auth.uid()));
