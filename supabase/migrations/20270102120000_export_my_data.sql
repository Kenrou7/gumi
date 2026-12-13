-- Derecho de acceso (Ley 25.326): la persona descarga todo lo que Gumi guarda de ella.
-- Solo filtra por auth.uid(): nunca devuelve filas de otras personas (ni de otros alumnos de
-- la misma clase). Los datos del comercio que hacen falta para entender cada fila (nombre del
-- comercio, título y horario de la clase) son los de la propia reserva.
create function public.export_my_data()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (
      select to_jsonb(p) from (
        select full_name, phone, staff_phone, avatar_path, created_at, deactivated_at
        from public.profile where user_id = v_uid) p),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'status', m.status,
        'name_in_business', m.full_name, 'joined_at', m.created_at) order by m.created_at)
      from public.membership m join public.business b on b.id = m.business_id
      where m.user_id = v_uid), '[]'::jsonb),
    'teaching', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'display_name', i.display_name,
        'since', i.created_at) order by i.created_at)
      from public.instructor i join public.business b on b.id = i.business_id
      where i.user_id = v_uid), '[]'::jsonb),
    'bookings', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'class', s.title,
        'starts_at', s.starts_at, 'status', bk.status, 'booked_at', bk.created_at,
        'cancelled_at', bk.cancelled_at) order by bk.created_at)
      from public.booking bk
      join public.business b on b.id = bk.business_id
      join public.class_session s on s.id = bk.session_id and s.business_id = bk.business_id
      where bk.user_id = v_uid), '[]'::jsonb),
    'credit_movements', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'delta', l.delta,
        'reason', l.reason, 'note', l.note, 'at', l.created_at) order by l.created_at)
      from public.credit_ledger l join public.business b on b.id = l.business_id
      where l.user_id = v_uid), '[]'::jsonb),
    'payment_requests', coalesce((
      select jsonb_agg(jsonb_build_object('business', b.name, 'status', r.status,
        'total_ars', r.total_ars, 'lines', r.lines, 'created_at', r.created_at,
        'resolved_at', r.resolved_at) order by r.created_at)
      from public.payment_request r join public.business b on b.id = r.business_id
      where r.user_id = v_uid), '[]'::jsonb),
    'legal_acceptances', coalesce((
      select jsonb_agg(jsonb_build_object('kind', a.kind, 'version', a.version,
        'accepted_at', a.accepted_at) order by a.accepted_at)
      from public.legal_acceptance a where a.user_id = v_uid), '[]'::jsonb)
  );
end $$;

revoke all on function public.export_my_data() from public, anon, authenticated;
grant execute on function public.export_my_data() to authenticated;
