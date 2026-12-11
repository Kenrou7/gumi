-- Cómo te pagan: alias/CBU, titular y celular para comprobantes. Un registro por comercio.
-- No es público: lo escribe y lee el profe; el alumno activo del comercio lo lee por get_payment_info.

create table public.payment_info (
  business_id uuid primary key references public.business (id) on delete cascade,
  -- Alias (6 a 20: letras, números, punto y guion) o CBU/CVU (22 dígitos). El dígito verificador se valida en la app.
  payment_key text not null
    check (payment_key ~ '^[A-Za-z0-9.-]{6,20}$' or payment_key ~ '^[0-9]{22}$'),
  holder_name text not null check (char_length(btrim(holder_name)) between 1 and 80),
  -- Celular argentino en formato internacional sin "+": 54 9 + 10 dígitos (arma el link de wa.me).
  whatsapp text not null check (whatsapp ~ '^549[0-9]{10}$'),
  instructions text check (instructions is null or char_length(instructions) <= 200),
  updated_at timestamptz not null default now()
);

alter table public.payment_info enable row level security;
revoke all on public.payment_info from anon, authenticated;
grant select, insert on public.payment_info to authenticated;
-- business_id va en el grant porque el upsert de la app lo reenvía; la policy exige ser staff del destino.
grant update (business_id, payment_key, holder_name, whatsapp, instructions, updated_at)
  on public.payment_info to authenticated;

create policy payment_info_select on public.payment_info for select to authenticated
  using (public.is_business_staff(business_id));
create policy payment_info_insert on public.payment_info for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy payment_info_update on public.payment_info for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

-- Para el alumno que va a pagar: solo si es miembro activo del comercio (o staff). Sin datos → ninguna fila.
create function public.get_payment_info(p_business_id uuid)
returns table (payment_key text, holder_name text, whatsapp text, instructions text)
language sql stable security definer set search_path = ''
as $$
  select p.payment_key, p.holder_name, p.whatsapp, p.instructions
  from public.payment_info p
  where p.business_id = p_business_id
    and (public.is_business_member(p_business_id) or public.is_business_staff(p_business_id));
$$;
revoke all on function public.get_payment_info(uuid) from public, anon, authenticated;
grant execute on function public.get_payment_info(uuid) to authenticated;
