-- Permisos que necesitan las Edge Functions que entran con la service role. En local la service
-- role los tiene por defecto, en el proyecto alojado no: este test documenta cuáles se dan de
-- forma explícita en las migraciones para que nadie los saque.
begin;
select plan(2);

select is(has_table_privilege('service_role', 'public.business', 'select'), true,
  'business-map lee las coordenadas del comercio');
select is(has_table_privilege('service_role', 'public.profile', 'select, update'), true,
  'copy-google-avatar lee y actualiza el perfil');

select * from finish();
rollback;
