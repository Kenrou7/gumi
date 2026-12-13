-- Perfil del alumno: mis comercios con créditos, historial de créditos por comercio y
-- "Dejar este comercio". Todo es del usuario logueado: nunca devuelve datos de otras personas.

-- Comercios donde la persona logueada es alumna, con créditos vigentes (mismo criterio que
-- get_my_credits: packs no vencidos) y cantidad de reservas futuras vivas.
create function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer
)
language sql stable security definer set search_path = ''
as $$
  select b.id, b.slug, b.name,
         coalesce((
           select sum(l.delta) from public.credit_pack p
           join public.credit_ledger l on l.pack_id = p.id
           where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
         ), 0)::integer,
         (select count(*) from public.booking bk
          join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
          where bk.business_id = b.id and bk.user_id = m.user_id
            and bk.status in ('pending', 'confirmed')
            and s.status = 'scheduled' and s.starts_at > now())::integer
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
  order by b.name;
$$;

-- Movimientos de créditos de la persona logueada en un comercio, los más nuevos primero.
create function public.get_my_credit_history(p_slug text, p_limit integer default 50)
returns table (
  entry_id uuid,
  created_at timestamptz,
  delta integer,
  reason public.ledger_reason,
  note text,
  session_title text,
  session_starts_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.created_at, l.delta, l.reason, l.note, s.title, s.starts_at
  from public.business b
  join public.credit_ledger l on l.business_id = b.id
  left join public.booking bk on bk.id = l.booking_id and bk.business_id = l.business_id
  left join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
  where b.slug = p_slug and l.user_id = (select auth.uid())
  order by l.created_at desc, l.id
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- Deja el comercio: cancela las reservas futuras (sin importar la ventana de cancelación y
-- sin devolver créditos, porque los créditos se pierden) y borra la membresía, que arrastra
-- reservas, packs y movimientos de esa persona en ese comercio. Para volver hay que sumarse
-- de nuevo. Errores (message): not_a_member.
create function public.leave_business(p_slug text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_membership public.membership;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select m.* into v_membership from public.membership m
  join public.business b on b.id = m.business_id
  where b.slug = p_slug and m.user_id = v_uid for update of m;
  if v_membership.id is null then
    raise exception 'not_a_member' using errcode = 'P0002';
  end if;

  -- El borrado de la membresía también se llevaría las reservas; cancelarlas antes deja
  -- el estado explícito dentro de la transacción (los triggers y avisos ven "cancelled").
  update public.booking bk set status = 'cancelled', cancelled_at = now()
  from public.class_session s
  where s.id = bk.session_id and s.business_id = bk.business_id
    and bk.business_id = v_membership.business_id and bk.user_id = v_uid
    and bk.status in ('pending', 'confirmed') and s.starts_at > now();

  delete from public.membership where id = v_membership.id;
end $$;

revoke all on function public.get_my_businesses(), public.get_my_credit_history(text, integer),
  public.leave_business(text) from public, anon, authenticated;
grant execute on function public.get_my_businesses(), public.get_my_credit_history(text, integer),
  public.leave_business(text) to authenticated;
