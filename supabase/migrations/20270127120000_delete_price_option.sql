-- Borrar un pack del comercio. Las compras guardan una foto de lo comprado (payment_request.lines
-- con el option_id y el precio), así que un pack que alguien compró, o que tiene un pago
-- pendiente, no se borra: se desactiva. La regla vive acá y no solo en la pantalla.
-- Errores (message): option_sold, not_a_pack.

-- Un pedido rechazado no compró nada, por eso no cuenta.
create function public.price_option_is_sold(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.payment_request pr
    where pr.status <> 'rejected'
      and pr.lines @> jsonb_build_array(jsonb_build_object('option_id', p_id))
  )
$$;
revoke all on function public.price_option_is_sold(uuid) from public, anon, authenticated;

-- Ids de los packs del comercio que ya se vendieron (o esperan pago): la pantalla no ofrece borrarlos.
create function public.get_sold_price_option_ids(p_business_id uuid)
returns setof uuid
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select o.id from public.price_option o
    where o.business_id = p_business_id and public.price_option_is_sold(o.id);
end $$;
revoke all on function public.get_sold_price_option_ids(uuid) from public, anon, authenticated;
grant execute on function public.get_sold_price_option_ids(uuid) to authenticated;

create function public.delete_price_option(p_option_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_option public.price_option;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  select * into v_option from public.price_option o where o.id = p_option_id for update;
  if not found or not public.is_business_staff(v_option.business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_option.kind <> 'pack' then
    raise exception 'not_a_pack' using errcode = 'P0001';
  end if;
  if public.price_option_is_sold(p_option_id) then
    raise exception 'option_sold' using errcode = 'P0001';
  end if;
  delete from public.price_option where id = p_option_id;
end $$;
revoke all on function public.delete_price_option(uuid) from public, anon, authenticated;
grant execute on function public.delete_price_option(uuid) to authenticated;
