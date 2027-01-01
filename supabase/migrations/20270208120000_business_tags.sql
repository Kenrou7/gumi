-- Etiquetas del comercio (carta yVoAXjEf): palabras cortas que pone el staff ("cerámica", "niños")
-- y que se ven en la página del comercio y sirven de filtro en Explorar y Mis comercios.
-- Son datos públicos del comercio, sin datos de personas. "ceramica" y "cerámica" son etiquetas
-- distintas; el dueño las unifica renombrando o borrando la suya.

-- Forma única de una etiqueta: minúsculas, sin espacios de más.
create function public.normalize_tag(p_name text)
returns text
language sql immutable parallel safe set search_path = ''
as $$ select lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'))) $$;
revoke all on function public.normalize_tag(text) from public, anon, authenticated;
-- Lo usa el check de la tabla, que corre con el rol de quien escribe.
grant execute on function public.normalize_tag(text) to authenticated;

create table public.business_tag (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete cascade,
  name text not null check (name = public.normalize_tag(name) and length(name) between 1 and 30),
  created_at timestamptz not null default now(),
  unique (business_id, name)
);

-- Normaliza al escribir (así el cliente no tiene que acordarse) y limita la cantidad por comercio.
create function public.business_tag_guard()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.name := public.normalize_tag(new.name);
  if tg_op = 'INSERT' then
    -- Serializa altas del mismo comercio para que el tope no se pase con dos pedidos a la vez.
    perform pg_advisory_xact_lock(hashtext('business_tag:' || new.business_id::text));
    if (select count(*) from public.business_tag t where t.business_id = new.business_id) >= 10 then
      raise exception 'Un comercio puede tener hasta 10 etiquetas' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.business_tag_guard() from public, anon, authenticated;
create trigger business_tag_guard before insert or update of name on public.business_tag
  for each row execute function public.business_tag_guard();

alter table public.business_tag enable row level security;
revoke all on public.business_tag from anon, authenticated;
grant select, insert, delete on public.business_tag to authenticated;
grant update (name) on public.business_tag to authenticated;

-- El público las lee por las funciones de abajo; la tabla es solo del staff.
create policy business_tag_select on public.business_tag for select to authenticated
  using (public.is_business_staff(business_id));
create policy business_tag_insert on public.business_tag for insert to authenticated
  with check (public.is_business_staff(business_id));
create policy business_tag_update on public.business_tag for update to authenticated
  using (public.is_business_staff(business_id)) with check (public.is_business_staff(business_id));
create policy business_tag_delete on public.business_tag for delete to authenticated
  using (public.is_business_staff(business_id));

-- ---------------------------------------------------------------- catálogo para filtrar y sugerir
-- Las etiquetas que hoy usan los comercios de Explorar, las más usadas primero.
create function public.list_business_tags()
returns table (name text, businesses integer)
language sql stable security definer set search_path = ''
as $$
  select t.name, count(*)::int
  from public.business_tag t
  join public.business b on b.id = t.business_id
  where b.listed_in_explore and b.paused_at is null
    and public.business_booking_ready(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
  group by t.name
  order by count(*) desc, t.name
  limit 30;
$$;
revoke all on function public.list_business_tags() from public, anon, authenticated;
grant execute on function public.list_business_tags() to anon, authenticated;

-- ---------------------------------------------------------------- Explorar: filtro por etiqueta
drop function public.list_public_businesses(text, integer, integer);
create function public.list_public_businesses(
  p_query text default null, p_limit integer default 20, p_offset integer default 0,
  p_tag text default null
)
returns table (
  slug text, name text, description text, address text, upcoming_classes integer, logo_path text,
  latitude numeric, longitude numeric
)
language sql stable security definer set search_path = ''
as $$
  select b.slug, b.name, b.description, b.address,
         (select count(*)::int from public.class_session s
          where s.business_id = b.id and s.status = 'scheduled'
            and s.starts_at > now() and s.starts_at <= now() + interval '7 days'),
         b.logo_path, b.latitude, b.longitude
  from public.business b
  where b.listed_in_explore and b.paused_at is null
    and not public.is_business_staff(b.id)
    and public.business_booking_ready(b.id)
    and exists (
      select 1 from public.subscription sub
      where sub.business_id = b.id and sub.status = 'active'
    )
    and (
      nullif(btrim(p_query), '') is null
      or strpos(public.search_key(b.name), public.search_key(btrim(p_query))) > 0
      or strpos(public.search_key(b.address), public.search_key(btrim(p_query))) > 0
    )
    and (
      nullif(public.normalize_tag(p_tag), '') is null
      or exists (
        select 1 from public.business_tag t
        where t.business_id = b.id and t.name = public.normalize_tag(p_tag)
      )
    )
  order by b.name, b.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.list_public_businesses(text, integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.list_public_businesses(text, integer, integer, text)
  to anon, authenticated;

-- ---------------------------------------------------------------- Mis comercios: etiquetas de cada uno
drop function public.get_my_businesses();
create function public.get_my_businesses()
returns table (
  business_id uuid,
  slug text,
  name text,
  credits integer,
  upcoming_bookings integer,
  has_prices boolean,
  logo_path text,
  address text,
  next_expiry timestamptz,
  latitude numeric,
  longitude numeric,
  tags text[]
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
            and s.status = 'scheduled' and s.starts_at > now())::integer,
         exists (select 1 from public.price_option o where o.business_id = b.id and o.active),
         b.logo_path,
         b.address,
         (select min(p.expires_at) from public.credit_pack p
          where p.business_id = b.id and p.user_id = m.user_id and p.expires_at > now()
            and (select coalesce(sum(l.delta), 0) from public.credit_ledger l
                 where l.pack_id = p.id) > 0),
         b.latitude, b.longitude,
         coalesce((select array_agg(t.name order by t.name) from public.business_tag t
                   where t.business_id = b.id), '{}')
  from public.membership m
  join public.business b on b.id = m.business_id
  where m.user_id = (select auth.uid()) and m.status = 'active'
    and b.paused_at is null
    and not public.is_business_staff(b.id)
  order by b.name;
$$;
revoke all on function public.get_my_businesses() from public, anon, authenticated;
grant execute on function public.get_my_businesses() to authenticated;

-- ---------------------------------------------------------------- página del comercio
drop function public.get_public_business(text);
create function public.get_public_business(p_slug text)
returns table (
  name text, address text, contact_phone text, description text, logo_path text,
  is_staff boolean, is_paused boolean, bookings_open boolean,
  latitude numeric, longitude numeric, tags text[]
)
language sql stable security definer set search_path = ''
as $$
  select case when v.open then b.name end,
         case when v.open then b.address end,
         case when v.open then b.contact_phone end,
         case when v.open then b.description end,
         case when v.open then b.logo_path end,
         case when v.open then v.staff else false end,
         not v.open,
         v.open and (v.staff or public.student_can_book(b.id, (select auth.uid()))),
         case when v.open then b.latitude end,
         case when v.open then b.longitude end,
         case when v.open then coalesce((select array_agg(t.name order by t.name)
           from public.business_tag t where t.business_id = b.id), '{}') else '{}' end
  from public.business b
  cross join lateral (
    select public.is_business_staff(b.id) as staff,
           (b.paused_at is null or public.is_business_staff(b.id)) as open
  ) v
  where b.slug = p_slug;
$$;
revoke all on function public.get_public_business(text) from public;
grant execute on function public.get_public_business(text) to anon, authenticated;
