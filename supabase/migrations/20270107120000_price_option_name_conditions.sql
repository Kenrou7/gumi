-- Packs con nombre y condiciones.
--
-- Cada oferta de precio (price_option) tiene un nombre ("Pack de 4", "Promo verano") y, opcionalmente,
-- condiciones en texto corto ("Válido de lunes a viernes"). Ya no hay un solo pack por cantidad:
-- puede haber un "Pack de 4" y una "Promo 4 clases" a la vez.
--
-- Una oferta es "especial" (is_special) cuando tiene condiciones. El total automático del alumno
-- (la combinación más barata) usa solo las comunes; las especiales se eligen a mano.
--
-- CRITERIO PARA CRECER: los próximos tipos de pack (pareja, restricción por día o por clase) se
-- suman como columnas opcionales de price_option, cada una con su check, y entran en la
-- definición de is_special ("alguna condición distinta de la común"). Nada de casos especiales
-- en el código por nombre o por cantidad.

alter table public.price_option add column name text, add column conditions text;

update public.price_option
set name = case when kind = 'single' then 'Clase suelta' else 'Pack de ' || quantity end;

alter table public.price_option
  alter column name set not null,
  add constraint price_option_name_length check (btrim(name) <> '' and char_length(name) <= 40),
  add constraint price_option_conditions_length
    check (conditions is null or (btrim(conditions) <> '' and char_length(conditions) <= 200)),
  add column is_special boolean generated always as (conditions is not null) stored;

drop index public.price_option_pack_quantity_idx;

-- Sin nombre al crear, el nombre por defecto sale de la cantidad; después se puede editar,
-- pero nunca dejar vacío (lo frena el check).
create function public.price_option_default_name()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.name := nullif(btrim(coalesce(new.name, '')), '');
  if new.name is null then
    new.name := case when new.kind = 'single' then 'Clase suelta' else 'Pack de ' || new.quantity end;
  end if;
  new.conditions := nullif(btrim(coalesce(new.conditions, '')), '');
  return new;
end $$;
revoke all on function public.price_option_default_name() from public, anon, authenticated;
create trigger price_option_default_name before insert on public.price_option
  for each row execute function public.price_option_default_name();

grant update (name, conditions) on public.price_option to authenticated;

drop function public.get_public_prices(text);
create function public.get_public_prices(p_slug text)
returns table (id uuid, kind public.price_kind, quantity integer, price_ars integer,
               validity_days integer, name text, conditions text, is_special boolean)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.kind, o.quantity, o.price_ars, o.validity_days, o.name, o.conditions, o.is_special
  from public.price_option o join public.business b on b.id = o.business_id
  where b.slug = p_slug and o.active
  order by (o.kind = 'pack'), o.position, o.quantity;
$$;
revoke all on function public.get_public_prices(text) from public, anon, authenticated;
grant execute on function public.get_public_prices(text) to anon, authenticated;
