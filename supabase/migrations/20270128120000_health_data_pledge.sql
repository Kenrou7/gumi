-- Compromiso de los comercios de no pedir ni cargar datos de salud de sus clientes:
-- se registra como una aceptación legal más (usuario, tipo, versión y fecha).
alter table public.legal_acceptance drop constraint legal_acceptance_kind_check;
alter table public.legal_acceptance
  add constraint legal_acceptance_kind_check
  check (kind in ('terms', 'privacy', 'health_data_pledge'));
