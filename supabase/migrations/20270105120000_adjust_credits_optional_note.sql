-- Sumar créditos a mano: el motivo pasa a ser opcional. Quitar sigue exigiéndolo, porque
-- le saca algo al alumno y tiene que quedar el porqué en el ledger.
-- Errores: invalid_delta, note_required (solo al restar), invalid_days, not_a_member,
-- insufficient_credits.
create or replace function public.adjust_credits(
  p_business_id uuid, p_user_id uuid, p_delta integer, p_note text, p_days integer default 30
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := public.assert_staff(p_business_id);
  v_pack record;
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
    return;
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
end $$;
