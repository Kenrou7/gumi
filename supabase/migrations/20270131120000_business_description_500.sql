-- La descripción del comercio pasa de 280 a 500 caracteres (pedido de una usuaria real).
alter table public.business drop constraint business_description_check;
alter table public.business
  add constraint business_description_check
  check (description is null or length(description) <= 500);
