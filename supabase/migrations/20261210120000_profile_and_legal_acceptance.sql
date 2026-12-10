-- Perfil mínimo de cada usuario (nombre + teléfono opcional) y registro de la
-- aceptación de términos y privacidad (fecha y versión, Ley 25.326).
-- Son datos de la persona, no de un comercio: por eso no llevan business_id.

create table public.profile (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{6,20}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.legal_acceptance (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('terms', 'privacy')),
  version text not null check (length(btrim(version)) > 0),
  accepted_at timestamptz not null default now(),
  primary key (user_id, kind, version)
);

alter table public.profile enable row level security;
alter table public.legal_acceptance enable row level security;

revoke all on public.profile, public.legal_acceptance from anon;
revoke all on public.profile, public.legal_acceptance from authenticated;
grant select, insert, update on public.profile to authenticated;
-- Libro de solo-agregar: una aceptación no se edita ni se borra.
grant select, insert on public.legal_acceptance to authenticated;

create policy profile_select on public.profile for select to authenticated
  using (user_id = (select auth.uid()));
create policy profile_insert on public.profile for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy profile_update on public.profile for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy legal_acceptance_select on public.legal_acceptance for select to authenticated
  using (user_id = (select auth.uid()));
create policy legal_acceptance_insert on public.legal_acceptance for insert to authenticated
  with check (user_id = (select auth.uid()));

create function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profile_touch_updated_at before update on public.profile
  for each row execute function public.touch_updated_at();

-- Rol de la sesión: 'profe' si es dueño o profe de algún comercio, si no 'alumno'.
-- La app lo usa solo para ordenar la navegación; los permisos reales siguen en RLS.
create function public.my_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select case when
    exists (select 1 from public.instructor i where i.user_id = (select auth.uid()))
    or exists (select 1 from public.business b where b.owner_id = (select auth.uid()))
  then 'profe' else 'alumno' end;
$$;

revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;
