-- Sumar créditos a mano confirma solas las reservas pendientes del alumno en ese comercio,
-- de la clase más próxima a la más lejana, mientras alcancen los créditos (1 cada una, del
-- pack que vence primero, igual que approve_pending_booking). No toca clases ya empezadas ni
-- canceladas, ni solicitudes con pago por transferencia (siguen con "Confirmar pago").
-- Devuelve {"confirmed": [{booking_id, title, starts_at}]} (vacío al restar o sin pendientes).
drop function public.adjust_credits(uuid, uuid, integer, text, integer);
create function public.adjust_credits(
  p_business_id uuid, p_user_id uuid, p_delta integer, p_note text, p_days integer default 30
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.assert_staff(p_business_id);
  v_pack record;
  v_pending record;
  v_pack_id uuid;
  v_confirmed jsonb := '[]'::jsonb;
  v_remaining integer := -coalesce(p_delta, 0);
  v_take integer;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if p_delta is null or p_delta = 0 then
    raise exception 'invalid_delta' using errcode = 'P0001';
  end if;
  if p_delta < 0 and v_note is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;
  if p_days is null or p_days < 1 then
    raise exception 'invalid_days' using errcode = 'P0001';
  end if;
  perform 1 from public.membership m
  where m.business_id = p_business_id and m.user_id = p_user_id for update;
  if not found then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;

  if p_delta > 0 then
    perform public.grant_pack(p_business_id, p_user_id, p_delta, p_days,
                              'manual_adjustment', v_note, v_uid);
    for v_pending in
      select b.id, s.title, s.starts_at
      from public.booking b
      join public.class_session s on s.id = b.session_id
      where b.business_id = p_business_id and b.user_id = p_user_id
        and b.status = 'pending' and b.payment_request_id is null
        and s.status = 'scheduled' and s.starts_at > now()
      order by s.starts_at, b.id
      for update of b
    loop
      v_pack_id := public.next_usable_pack(p_business_id, p_user_id);
      exit when v_pack_id is null;
      insert into public.credit_ledger (business_id, user_id, pack_id, booking_id, delta, reason, created_by)
      values (p_business_id, p_user_id, v_pack_id, v_pending.id, -1, 'booking', v_uid);
      update public.booking set status = 'confirmed' where id = v_pending.id;
      update public.staff_notification set read_at = coalesce(read_at, now())
      where booking_id = v_pending.id;
      v_confirmed := v_confirmed || jsonb_build_object(
        'booking_id', v_pending.id, 'title', v_pending.title, 'starts_at', v_pending.starts_at);
    end loop;
    return jsonb_build_object('confirmed', v_confirmed);
  end if;

  for v_pack in
    select p.id,
           (select coalesce(sum(l.delta), 0) from public.credit_ledger l where l.pack_id = p.id) as balance
    from public.credit_pack p
    where p.business_id = p_business_id and p.user_id = p_user_id and p.expires_at > now()
    order by p.expires_at, p.created_at
  loop
    continue when v_pack.balance <= 0;
    v_take := least(v_pack.balance, v_remaining);
    insert into public.credit_ledger (business_id, user_id, pack_id, delta, reason, note, created_by)
    values (p_business_id, p_user_id, v_pack.id, -v_take, 'manual_adjustment', v_note, v_uid);
    v_remaining := v_remaining - v_take;
    exit when v_remaining = 0;
  end loop;
  if v_remaining > 0 then
    -- La excepción aborta la transacción: no queda ningún movimiento parcial.
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;
  return jsonb_build_object('confirmed', v_confirmed);
end $$;

revoke all on function public.adjust_credits(uuid, uuid, integer, text, integer)
  from public, anon, authenticated;
grant execute on function public.adjust_credits(uuid, uuid, integer, text, integer) to authenticated;
