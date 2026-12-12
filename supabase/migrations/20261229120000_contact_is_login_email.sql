-- El mail de contacto es el de ingreso: no hay un segundo mail.
-- Qué pasa con lo cargado: profile.contact_email se borra (era opcional y nadie lo pidió);
-- el profe pasa a ver el mail de ingreso de sus alumnos.
-- Teléfono como profe: por defecto es el mismo de siempre; si la persona elige "otros datos de
-- contacto como profe" se guarda acá (null = usar el mismo).

drop function public.get_student_contact(uuid, uuid);
alter table public.profile drop column contact_email;

alter table public.profile
  add column staff_phone text
    check (staff_phone is null or (
      staff_phone ~ '^\+54 ?9[0-9 ()-]*$'
      and length(regexp_replace(staff_phone, '[^0-9]', '', 'g')) = 13
    ));

-- Contacto de un alumno, solo para el staff del comercio y solo si es miembro de él.
create function public.get_student_contact(p_business_id uuid, p_user_id uuid)
returns table (phone text, contact_email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select pr.phone, u.email::text
  from public.membership m
  join public.profile pr on pr.user_id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.business_id = p_business_id and m.user_id = p_user_id;
end $$;

revoke all on function public.get_student_contact(uuid, uuid) from public, anon;
grant execute on function public.get_student_contact(uuid, uuid) to authenticated;
