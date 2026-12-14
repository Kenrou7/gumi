-- Datos de cobro en el resumen de la reserva: el alumno que todavía no es miembro (reservar lo suma
-- recién al confirmar) tiene que ver a quién va a transferir antes de confirmar. Se lee por slug
-- porque es lo que conoce la página pública. Un alumno bloqueado en el comercio no lo ve.
create function public.get_checkout_payment_info(p_slug text)
returns table (payment_key text, holder_name text, whatsapp text, instructions text)
language sql stable security definer set search_path = ''
as $$
  select p.payment_key, p.holder_name, p.whatsapp, p.instructions
  from public.payment_info p
  join public.business b on b.id = p.business_id
  where b.slug = p_slug
    and (select auth.uid()) is not null
    and not exists (
      select 1 from public.membership m
      where m.business_id = b.id and m.user_id = (select auth.uid()) and m.status = 'blocked'
    );
$$;
revoke all on function public.get_checkout_payment_info(text) from public, anon, authenticated;
grant execute on function public.get_checkout_payment_info(text) to authenticated;
