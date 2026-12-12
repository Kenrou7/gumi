-- Contacto del perfil: teléfono argentino (+54 9 …) y mail de contacto opcional.
-- El profe ve el contacto solo de los alumnos de sus comercios (get_student_contact);
-- el SELECT directo de profile sigue siendo solo del dueño de la fila.

alter table public.profile
  add column contact_email text
    check (contact_email is null or (length(contact_email) <= 254
      and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'));

-- Celular argentino: +54 9, código de área y número suman 10 dígitos (separadores libres).
-- NOT VALID: no revalida filas viejas, pero toda escritura nueva sí cumple.
alter table public.profile drop constraint profile_phone_check;
alter table public.profile
  add constraint profile_phone_check
    check (phone is null or (
      phone ~ '^\+54 ?9[0-9 ()-]*$'
      and length(regexp_replace(phone, '[^0-9]', '', 'g')) = 13
    )) not valid;

-- Contacto de un alumno, solo para el staff del comercio y solo si es miembro de él.
create function public.get_student_contact(p_business_id uuid, p_user_id uuid)
returns table (phone text, contact_email text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_staff(p_business_id);
  return query
  select pr.phone, pr.contact_email
  from public.membership m
  join public.profile pr on pr.user_id = m.user_id
  where m.business_id = p_business_id and m.user_id = p_user_id;
end $$;

revoke all on function public.get_student_contact(uuid, uuid) from public, anon;
grant execute on function public.get_student_contact(uuid, uuid) to authenticated;
