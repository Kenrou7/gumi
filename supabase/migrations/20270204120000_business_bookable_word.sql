-- Vocabulario (7jiF5TQF, devuelta): lo que se reserva también se elige para todo el comercio.
-- La palabra del comercio es la de los horarios nuevos y la que usan las pantallas del comercio
-- que no hablan de un horario puntual (precios, packs, avisos). Cada horario puede seguir
-- eligiendo la suya en su formulario.
alter table public.business
  add column bookable_singular text not null default 'turno'
    check (public.is_valid_vocab_word(bookable_singular)),
  add column bookable_plural text not null default 'turnos'
    check (public.is_valid_vocab_word(bookable_plural)),
  add column bookable_gender text not null default 'm' check (bookable_gender in ('f', 'm'));
-- Lo que ya existía se veía como "clase".
update public.business set bookable_singular = 'clase', bookable_plural = 'clases', bookable_gender = 'f';

-- La actividad por defecto sigue la palabra del comercio.
create or replace function public.default_activity_id(p_business_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.activity (business_id, singular, plural, gender)
  select b.id, b.bookable_singular, b.bookable_plural, b.bookable_gender
  from public.business b where b.id = p_business_id
  on conflict (business_id, singular, plural, gender) do nothing;
  select a.id into v_id from public.activity a
  join public.business b on b.id = a.business_id
  where b.id = p_business_id and a.singular = b.bookable_singular
    and a.plural = b.bookable_plural and a.gender = b.bookable_gender;
  return v_id;
end $$;

-- El profe elige la palabra de todo el comercio: queda como la de los horarios nuevos y se
-- aplica a todos los horarios y a sus sesiones futuras (las pasadas quedan como estaban).
-- Errores (message): invalid_word.
create function public.set_business_bookable_word(
  p_business_id uuid, p_singular text, p_plural text, p_gender text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_singular text := lower(btrim(coalesce(p_singular, '')));
  v_plural text := lower(btrim(coalesce(p_plural, '')));
  v_activity uuid;
begin
  if (select auth.uid()) is null or not public.is_business_staff(p_business_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.is_valid_vocab_word(v_singular) or not public.is_valid_vocab_word(v_plural)
     or p_gender not in ('f', 'm') then
    raise exception 'invalid_word' using errcode = 'P0001';
  end if;
  update public.business
  set bookable_singular = v_singular, bookable_plural = v_plural, bookable_gender = p_gender
  where id = p_business_id;
  v_activity := public.default_activity_id(p_business_id);
  -- Los horarios llevan a sus sesiones futuras (trigger class_template_sync_activity).
  update public.class_template set activity_id = v_activity
  where business_id = p_business_id and activity_id <> v_activity;
end $$;
revoke all on function public.set_business_bookable_word(uuid, text, text, text) from public, anon;
grant execute on function public.set_business_bookable_word(uuid, text, text, text) to authenticated;

-- Las palabras del comercio: ahora también la fila 'bookable' (la del comercio entero).
create or replace function public.get_business_vocabulary(p_business_id uuid)
returns table (kind text, id uuid, singular text, plural text, gender text)
language sql stable security definer set search_path = ''
as $$
  select 'booker'::text, b.id, b.booker_singular, b.booker_plural, b.booker_gender
  from public.business b where b.id = p_business_id
  union all
  select 'bookable'::text, b.id, b.bookable_singular, b.bookable_plural, b.bookable_gender
  from public.business b where b.id = p_business_id
  union all
  select 'activity'::text, a.id, a.singular, a.plural, a.gender
  from public.activity a where a.business_id = p_business_id
$$;
