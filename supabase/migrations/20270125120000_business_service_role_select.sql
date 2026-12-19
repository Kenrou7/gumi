-- La Edge Function business-map busca las coordenadas del comercio por slug con la service role.
-- En el proyecto alojado las tablas nuevas no le dan permisos a la service role por defecto (en
-- local sí), así que la función fallaba con 500 en dev. Mismo caso que profile
-- (20270120120000_profile_service_role_grants.sql). Solo lectura; la service role nunca llega
-- al cliente y RLS sigue activo para los demás roles.
grant select on public.business to service_role;
