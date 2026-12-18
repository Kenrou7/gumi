-- La Edge Function copy-google-avatar lee y actualiza profile con la service role. Esa tabla
-- se creó revocando permisos a anon y authenticated; si la service role no los hereda en el
-- proyecto, la función falla con "permission denied" (profile_failed). Se dan de forma explícita.
-- RLS sigue activo para los demás roles; la service role nunca llega al cliente.
grant select, update on public.profile to service_role;
