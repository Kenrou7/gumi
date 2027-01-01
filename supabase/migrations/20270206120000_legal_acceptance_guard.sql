-- Textos legales sin aceptar: la app muestra un modal que no se cierra, pero la base también lo
-- exige. Quien tiene perfil y no aceptó la versión vigente de términos y privacidad no puede
-- reservar ni pedir un pago (darse de baja y descargar los datos siguen andando).
--
-- La versión vigente vive acá y se actualiza en la misma migración que sube `version` en
-- src/features/legal/content/*.ts (lo verifica un test de la app).
create table public.legal_current_version (
  kind text primary key check (kind in ('terms', 'privacy')),
  version text not null check (length(btrim(version)) > 0)
);
alter table public.legal_current_version enable row level security;
revoke all on public.legal_current_version from anon, authenticated;
grant select on public.legal_current_version to authenticated;
create policy legal_current_version_select on public.legal_current_version
  for select to authenticated using (true);

insert into public.legal_current_version (kind, version) values
  ('terms', '2026-12-24'), ('privacy', '2026-12-24');

-- Cuentas sin perfil (las del seed de pruebas) todavía no pasaron por el alta: no se evalúan.
-- Sin sesión (cron, service role) tampoco: no hay a quién pedirle que acepte.
create function public.legal_acceptance_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null
     or not exists (select 1 from public.profile pr where pr.user_id = v_uid) then
    return new;
  end if;
  if exists (
    select 1 from public.legal_current_version c
    where not exists (
      select 1 from public.legal_acceptance a
      where a.user_id = v_uid and a.kind = c.kind and a.version = c.version
    )
  ) then
    raise exception 'legal_not_accepted' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger booking_legal_acceptance_guard before insert on public.booking
  for each row execute function public.legal_acceptance_guard();
create trigger payment_request_legal_acceptance_guard before insert on public.payment_request
  for each row execute function public.legal_acceptance_guard();

revoke all on function public.legal_acceptance_guard() from public, anon, authenticated;
