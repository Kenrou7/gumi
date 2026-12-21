-- Pedidos de baja (Disp. 954/2025, botón de baja y de arrepentimiento): cada eliminación de cuenta
-- deja un número de trámite con su fecha y estado, para poder responder reclamos. No guarda el mail
-- ni el id de la persona: la Política de privacidad promete borrarlos, y con el número alcanza
-- (se lo mostramos y se lo mandamos por mail).
create table public.account_deletion_request (
  id bigint generated always as identity primary key,
  ticket text generated always as ('B-' || lpad(id::text, 6, '0')) stored unique,
  -- Desde dónde se pidió: Perfil (con sesión), o los botones públicos de baja y de arrepentimiento.
  source text not null check (source in ('perfil', 'baja', 'arrepentimiento')),
  -- pending: recibido; completed: cuenta eliminada; blocked: profe con comercio activo; failed: error.
  status text not null default 'pending' check (status in ('pending', 'completed', 'blocked', 'failed')),
  email_sent boolean not null default false,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- Solo la Edge Function delete-account (service role): ningún cliente lee ni escribe.
alter table public.account_deletion_request enable row level security;
revoke all on public.account_deletion_request from public, anon, authenticated;
grant select, insert, update on public.account_deletion_request to service_role;

-- Las páginas públicas /baja y /arrepentimiento (y /reactivar, que faltaba) son rutas de primer
-- nivel: un comercio con ese slug las taparía.
create or replace function public.is_reserved_slug(p_slug text)
returns boolean
language sql immutable set search_path = ''
as $$
  select p_slug = any (array[
    'alumno', 'arrepentimiento', 'baja', 'bienvenida', 'comercio', 'dev', 'explorar', 'ingresar',
    'privacidad', 'profe', 'reactivar', 'terminos'
  ]);
$$;
