-- Precios del comercio: precio de la clase suelta y packs que define el profe.
-- No confundir con credit_pack (el pack ya cargado a un alumno): esto es la oferta de precios.

create type public.price_kind as enum ('single', 'pack');

create table public.price_option (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  kind public.price_kind not null,
  quantity integer not null,            -- clases que incluye (1 en la clase suelta)
  price_ars integer not null check (price_ars > 0 and price_ars <= 100000000),
  validity_days integer,                -- vencimiento del pack desde la compra; null en la suelta
  active boolean not null default true,
  position integer not null default 0,  -- orden de aparición en la página del comercio
  created_at timestamptz not null default now(),
  constraint price_option_single_shape
    check (kind <> 'single' or (quantity = 1 and validity_days is null)),
  constraint price_option_pack_shape
    check (kind <> 'pack' or (quantity >= 2 and quantity <= 100
      and coalesce(validity_days between 1 and 365, false)))
);
-- Una clase suelta por comercio y un solo pack por cantidad.
create unique index price_option_single_idx on public.price_option (business_id)
  where kind = 'single';
create unique index price_option_pack_quantity_idx on public.price_option (business_id, quantity)
  where kind = 'pack';

-- Los nuevos packs van al final de la lista.
create function public.price_option_set_position()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  select coalesce(max(o.position) + 1, 0) into new.position
  from public.price_option o where o.business_id = new.business_id;
  return new;
end $$;
revoke all on function public.price_option_set_position() from public, anon, authenticated;
create trigger price_option_set_position before insert on public.price_option
  for each row execute function public.price_option_set_position();

alter table public.price_option enable row level security;
revoke all on public.price_option from anon, authenticated;
grant select, insert on public.price_option to authenticated;
grant update (price_ars, quantity, validity_days, active) on public.price_option to authenticated;

-- El profe ve y edita los de su comercio. Los alumnos leen los activos por get_public_prices.
create policy price_option_select on public.price_option for select to authenticated
  using (public.is_business_staff(business_id));
create policy price_option_insert on public.price_option for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy price_option_update on public.price_option for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));

-- Precios activos de un comercio por slug (sin sesión): la suelta primero, después los packs en orden.
create function public.get_public_prices(p_slug text)
returns table (id uuid, kind public.price_kind, quantity integer, price_ars integer, validity_days integer)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.kind, o.quantity, o.price_ars, o.validity_days
  from public.price_option o join public.business b on b.id = o.business_id
  where b.slug = p_slug and o.active
  order by (o.kind = 'pack'), o.position, o.quantity;
$$;

-- Reordena los packs en una sola transacción: p_ids en el orden nuevo (todos los del comercio).
create function public.reorder_price_options(p_business_id uuid, p_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_business_staff(p_business_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.price_option o where o.business_id = p_business_id and o.kind = 'pack')
       <> (select count(distinct x) from unnest(p_ids) x)
     or cardinality(p_ids) <> (select count(distinct x) from unnest(p_ids) x)
     or exists (select 1 from unnest(p_ids) x
                where not exists (select 1 from public.price_option o
                                  where o.id = x and o.business_id = p_business_id and o.kind = 'pack')) then
    raise exception 'invalid_order' using errcode = 'P0001';
  end if;
  update public.price_option o set position = t.ord - 1
  from unnest(p_ids) with ordinality as t (id, ord)
  where o.id = t.id;
end $$;

revoke all on function public.get_public_prices(text), public.reorder_price_options(uuid, uuid[])
  from public, anon, authenticated;
grant execute on function public.get_public_prices(text) to anon, authenticated;
grant execute on function public.reorder_price_options(uuid, uuid[]) to authenticated;
