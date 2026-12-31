-- Servicios: se saca el paso de horarios (Dani, 25/12). Los horarios libres se encadenan desde
-- el fin del turno anterior más la preparación, sin grilla (carta 3/5), y la preparación va de
-- a 5 minutos, igual que la duración de los servicios.

alter table public.business drop column slot_step_minutes;

-- Los valores guardados que no eran múltiplo de 5 suben al próximo múltiplo (sin pasar de 120).
update public.business
set prep_minutes = least(120, ceil(prep_minutes / 5.0)::integer * 5)
where prep_minutes % 5 <> 0;

alter table public.business
  add constraint business_prep_minutes_step check (prep_minutes % 5 = 0);
