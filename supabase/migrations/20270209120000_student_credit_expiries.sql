-- Cuántos créditos vigentes tiene un alumno por fecha de vencimiento (día en Buenos Aires),
-- de la fecha más próxima a la más lejana: el mismo orden con que adjust_credits descuenta.
-- Solo para el staff del comercio; devuelve cantidades y fechas, ningún dato de la persona.
create function public.get_student_credit_expiries(p_business_id uuid, p_user_id uuid)
returns table (expires_on date, credits integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select (p.expires_at at time zone 'America/Argentina/Buenos_Aires')::date as expires_on,
         sum(b.balance)::integer as credits
  from public.credit_pack p
  cross join lateral (
    select coalesce(sum(l.delta), 0) as balance from public.credit_ledger l where l.pack_id = p.id
  ) b
  where p.business_id = p_business_id and p.user_id = p_user_id
    and p.expires_at > now() and b.balance > 0
  group by 1
  order by 1;
end $$;

revoke all on function public.get_student_credit_expiries(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_student_credit_expiries(uuid, uuid) to authenticated;
