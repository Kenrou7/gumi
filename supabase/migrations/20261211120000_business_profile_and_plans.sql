-- Alta de comercio: perfil del local, planes (límites en la base) y RPC transaccional
-- que crea comercio + profe (el dueño) + suscripción al plan Gratis.

-- ---------------------------------------------------------------- planes
create table public.plan (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z]+$'),
  name text not null check (length(btrim(name)) > 0),
  price_ars integer not null check (price_ars >= 0),
  max_active_members integer check (max_active_members > 0), -- null = a medida
  configurable_cancellation boolean not null default false,
  created_at timestamptz not null default now()
);

-- Valores de docs/PLAN.md; los precios se editan en la base, no en el código.
insert into public.plan (code, name, price_ars, max_active_members, configurable_cancellation)
values ('free', 'Gratis', 0, 30, false),
       ('basic', 'Básico', 30000, 600, true),
       ('deluxe', 'Deluxe', 50000, 4000, true);

create type public.subscription_status as enum ('active', 'cancelled');

create table public.subscription (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  plan_id uuid not null references public.plan (id) on delete restrict,
  status public.subscription_status not null default 'active',
  started_at timestamptz not null default now()
);
-- Una suscripción activa por comercio.
create unique index subscription_one_active_idx on public.subscription (business_id)
  where status = 'active';

alter table public.plan enable row level security;
alter table public.subscription enable row level security;
revoke all on public.plan, public.subscription from anon, authenticated;
grant select on public.plan, public.subscription to authenticated;

create policy plan_select on public.plan for select to authenticated using (true);
create policy subscription_select on public.subscription for select to authenticated
  using (public.is_business_staff(business_id));

-- ---------------------------------------------------------------- perfil del local
alter table public.business
  add column address text check (address is null or length(address) <= 200),
  add column contact_phone text check (contact_phone is null or contact_phone ~ '^\+?[0-9 ()-]{6,20}$'),
  add column description text check (description is null or length(description) <= 280),
  add column logo_path text, -- la subida llega con Storage (apagado en la config)
  add column cancellation_enabled boolean not null default true,
  add column cancellation_hours integer not null default 24 check (cancellation_hours > 0),
  add constraint business_name_length check (length(name) <= 80),
  add constraint business_slug_length check (length(slug) between 3 and 40);

-- El comercio se crea solo por la RPC; el slug (link público) y el dueño no se editan.
revoke insert on public.business, public.instructor from authenticated;
revoke update on public.business from authenticated;
-- cancellation_hours queda fuera: en el plan Gratis es fija (24 h); la edita la lógica de planes.
grant update (name, address, contact_phone, description, logo_path, cancellation_enabled)
  on public.business to authenticated;

-- ---------------------------------------------------------------- RPC
create function public.is_slug_available(p_slug text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (select 1 from public.business b where b.slug = p_slug);
$$;

create function public.create_business(
  p_name text,
  p_slug text,
  p_address text default null,
  p_contact_phone text default null,
  p_description text default null,
  p_cancellation_enabled boolean default true
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_business_id uuid;
  v_display_name text;
  v_free_plan uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- v1: un comercio por dueño.
  if exists (select 1 from public.business b where b.owner_id = v_uid) then
    raise exception 'business already exists' using errcode = 'P0001';
  end if;
  select pr.full_name into v_display_name from public.profile pr where pr.user_id = v_uid;
  if v_display_name is null then
    raise exception 'profile required' using errcode = 'P0001';
  end if;
  select p.id into v_free_plan from public.plan p where p.code = 'free';

  insert into public.business (name, slug, owner_id, address, contact_phone, description,
                               cancellation_enabled)
  values (btrim(p_name), p_slug, v_uid, nullif(btrim(p_address), ''),
          nullif(btrim(p_contact_phone), ''), nullif(btrim(p_description), ''),
          p_cancellation_enabled)
  returning id into v_business_id;

  insert into public.instructor (business_id, user_id, display_name)
  values (v_business_id, v_uid, v_display_name);

  insert into public.subscription (business_id, plan_id) values (v_business_id, v_free_plan);
  return v_business_id;
end $$;

-- Datos públicos del local para el link/QR (sin sesión).
create function public.get_public_business(p_slug text)
returns table (name text, address text, contact_phone text, description text, logo_path text)
language sql stable security definer set search_path = ''
as $$
  select b.name, b.address, b.contact_phone, b.description, b.logo_path
  from public.business b where b.slug = p_slug;
$$;

revoke all on function public.is_slug_available(text),
  public.create_business(text, text, text, text, text, boolean),
  public.get_public_business(text) from public, anon, authenticated;
grant execute on function public.is_slug_available(text),
  public.create_business(text, text, text, text, text, boolean) to authenticated;
grant execute on function public.get_public_business(text) to anon, authenticated;
