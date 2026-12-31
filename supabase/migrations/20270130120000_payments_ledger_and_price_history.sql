-- Registro de pagos que nunca se borra + historial de packs (antes de cobrar).
--
-- 1. payment_request (lo que el alumno le paga al comercio): sin `cascade`. Un comercio con
--    pagos no se borra (se archiva/pausa) y salir de un comercio no se lleva los pedidos del
--    alumno: quedan con su id (al eliminar la cuenta, delete_account ya los pasa al alumno
--    anonimizado). Cada cambio de estado queda en payment_event, que solo se agrega.
-- 2. payment (lo que Gumi le cobra al comercio: suscripciones): estado actual, ids de Mercado
--    Pago, montos (lista, descuentos, final) y retain_until = 10 años desde el cierre del
--    ejercicio (31/12 del año del pago). Todavía nada escribe acá: lo usan las cartas de
--    suscripciones. No guarda datos del comprador ni fiscales (eso va con el plan pago).
-- 3. price_option_version: cada cambio de precio o condiciones del pack cierra la versión
--    anterior (valid_to) y abre otra (valid_from). payment_request.lines[].version_id apunta a
--    la versión exacta que se compró. "Actuales" = valid_to is null (índice parcial).
--    price_option sigue siendo la oferta vigente con el mismo id, así que ninguna función ni
--    pantalla existente cambia.

-- ---------------------------------------------------------------- 3. versiones de packs
create table public.price_option_version (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.price_option (id) on delete cascade,
  business_id uuid not null references public.business (id) on delete cascade,
  kind public.price_kind not null,
  quantity integer not null,
  price_ars integer not null,
  validity_days integer,
  people_per_class integer not null,
  name text,
  conditions text,
  active boolean not null,
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  check (valid_to is null or valid_to >= valid_from)
);
-- Una sola versión vigente por pack; sirve también para buscarla rápido.
create unique index price_option_version_current_idx on public.price_option_version (option_id)
  where valid_to is null;
create index price_option_version_history_idx
  on public.price_option_version (business_id, option_id, valid_from);

insert into public.price_option_version
  (option_id, business_id, kind, quantity, price_ars, validity_days, people_per_class, name,
   conditions, active, valid_from)
select o.id, o.business_id, o.kind, o.quantity, o.price_ars, o.validity_days, o.people_per_class,
       o.name, o.conditions, o.active, o.created_at
from public.price_option o;

create function public.price_option_record_version()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (new.kind, new.quantity, new.price_ars, new.validity_days,
                           new.people_per_class, new.name, new.conditions, new.active)
       is not distinct from (old.kind, old.quantity, old.price_ars, old.validity_days,
                             old.people_per_class, old.name, old.conditions, old.active) then
    return new;
  end if;
  update public.price_option_version set valid_to = now()
  where option_id = new.id and valid_to is null;
  insert into public.price_option_version
    (option_id, business_id, kind, quantity, price_ars, validity_days, people_per_class, name,
     conditions, active)
  values (new.id, new.business_id, new.kind, new.quantity, new.price_ars, new.validity_days,
          new.people_per_class, new.name, new.conditions, new.active);
  return new;
end $$;
revoke all on function public.price_option_record_version() from public, anon, authenticated;
create trigger price_option_record_version after insert or update on public.price_option
  for each row execute function public.price_option_record_version();

alter table public.price_option_version enable row level security;
revoke all on public.price_option_version from anon, authenticated;
grant select on public.price_option_version to authenticated;
create policy price_option_version_select on public.price_option_version for select to authenticated
  using (public.is_business_staff(business_id));

-- Cada compra guarda la versión exacta de lo que compró (junto con la foto del precio).
create function public.payment_request_stamp_versions()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select coalesce(jsonb_agg(
           case when v.id is null then t.line else t.line || jsonb_build_object('version_id', v.id) end
           order by t.ord), '[]'::jsonb)
    into new.lines
  from jsonb_array_elements(new.lines) with ordinality as t (line, ord)
  left join public.price_option_version v
    on v.valid_to is null and v.business_id = new.business_id
   and v.option_id::text = t.line ->> 'option_id';
  return new;
end $$;
revoke all on function public.payment_request_stamp_versions() from public, anon, authenticated;
create trigger payment_request_stamp_versions before insert on public.payment_request
  for each row execute function public.payment_request_stamp_versions();

-- Los pedidos que ya existen: la versión que regía cuando se hicieron.
update public.payment_request r set lines = (
  select jsonb_agg(
           case when v.id is null then t.line else t.line || jsonb_build_object('version_id', v.id) end
           order by t.ord)
  from jsonb_array_elements(r.lines) with ordinality as t (line, ord)
  left join lateral (
    select pv.id from public.price_option_version pv
    where pv.business_id = r.business_id and pv.option_id::text = t.line ->> 'option_id'
    order by (pv.valid_from <= r.created_at) desc, pv.valid_from desc limit 1
  ) v on true);

-- ---------------------------------------------------------------- 1. pedidos sin cascade
alter table public.payment_request
  drop constraint payment_request_business_id_fkey,
  add constraint payment_request_business_id_fkey
    foreign key (business_id) references public.business (id) on delete restrict;
-- Salir del comercio borra la membresía: el pedido ya no depende de ella.
alter table public.payment_request drop constraint payment_request_business_id_user_id_fkey;
create index payment_request_business_created_idx on public.payment_request (business_id, created_at);

-- ---------------------------------------------------------------- 2. pagos de Gumi
create type public.payment_status as enum
  ('pending', 'approved', 'rejected', 'refunded', 'partially_refunded', 'charged_back');

create table public.payment (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete restrict,
  status public.payment_status not null default 'pending',
  mp_payment_id text,
  mp_preapproval_id text,
  currency text not null default 'ARS' check (currency = 'ARS'),
  list_price_ars integer not null check (list_price_ars >= 0),
  promo_code text,
  promo_discount_ars integer not null default 0 check (promo_discount_ars >= 0),
  annual_discount_ars integer not null default 0 check (annual_discount_ars >= 0),
  amount_ars integer not null check (amount_ars >= 0),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  -- Obligación fiscal de Gumi: se guarda hasta el 31/12 del año del pago + 10 años.
  retain_until date not null,
  constraint payment_amount_adds_up
    check (amount_ars = list_price_ars - promo_discount_ars - annual_discount_ars)
);
create unique index payment_mp_payment_idx on public.payment (mp_payment_id)
  where mp_payment_id is not null;
create index payment_business_created_idx on public.payment (business_id, created_at);

create function public.payment_set_retain_until()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.retain_until := make_date(
    extract(year from coalesce(new.paid_at, new.created_at)
                      at time zone 'America/Argentina/Buenos_Aires')::integer + 10,
    12, 31);
  return new;
end $$;
revoke all on function public.payment_set_retain_until() from public, anon, authenticated;
create trigger payment_set_retain_until before insert on public.payment
  for each row execute function public.payment_set_retain_until();

-- Un pago no se borra ni se le cambian los montos: solo avanza su estado y fechas.
create function public.payment_protect()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'payment_immutable' using errcode = 'P0001';
  end if;
  if (new.business_id, new.currency, new.list_price_ars, new.promo_code, new.promo_discount_ars,
      new.annual_discount_ars, new.amount_ars, new.retain_until, new.created_at)
     is distinct from
     (old.business_id, old.currency, old.list_price_ars, old.promo_code, old.promo_discount_ars,
      old.annual_discount_ars, old.amount_ars, old.retain_until, old.created_at) then
    raise exception 'payment_immutable' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.payment_protect() from public, anon, authenticated;
create trigger payment_protect before update or delete on public.payment
  for each row execute function public.payment_protect();

-- ---------------------------------------------------------------- historial de cambios
create type public.payment_event_kind as enum ('created', 'status_changed', 'refund', 'chargeback');

create table public.payment_event (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business (id) on delete restrict,
  payment_id uuid references public.payment (id) on delete restrict,
  payment_request_id uuid references public.payment_request (id) on delete restrict,
  kind public.payment_event_kind not null,
  status_from text,
  status_to text,
  amount_ars integer check (amount_ars > 0),
  reason text,
  created_at timestamptz not null default now(),
  constraint payment_event_one_target check ((payment_id is null) <> (payment_request_id is null)),
  constraint payment_event_refund_shape
    check (kind not in ('refund', 'chargeback') or (payment_id is not null and amount_ars is not null))
);
create index payment_event_business_created_idx on public.payment_event (business_id, created_at);
create index payment_event_payment_idx on public.payment_event (payment_id)
  where payment_id is not null;
create index payment_event_request_idx on public.payment_event (payment_request_id)
  where payment_request_id is not null;

create function public.payment_event_append_only()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'payment_event_append_only' using errcode = 'P0001';
end $$;
revoke all on function public.payment_event_append_only() from public, anon, authenticated;
create trigger payment_event_append_only before update or delete on public.payment_event
  for each row execute function public.payment_event_append_only();

-- Altas y cambios de estado de pedidos y pagos quedan solos, sin tocar las funciones que los hacen.
create function public.payment_request_log_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.payment_event (business_id, payment_request_id, kind, status_to)
    values (new.business_id, new.id, 'created', new.status::text);
  elsif new.status is distinct from old.status then
    insert into public.payment_event (business_id, payment_request_id, kind, status_from, status_to)
    values (new.business_id, new.id, 'status_changed', old.status::text, new.status::text);
  end if;
  return null;
end $$;
revoke all on function public.payment_request_log_event() from public, anon, authenticated;
create trigger payment_request_log_event after insert or update of status on public.payment_request
  for each row execute function public.payment_request_log_event();

create function public.payment_log_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.payment_event (business_id, payment_id, kind, status_to)
    values (new.business_id, new.id, 'created', new.status::text);
  elsif new.status is distinct from old.status then
    insert into public.payment_event (business_id, payment_id, kind, status_from, status_to)
    values (new.business_id, new.id, 'status_changed', old.status::text, new.status::text);
  end if;
  return null;
end $$;
revoke all on function public.payment_log_event() from public, anon, authenticated;
create trigger payment_log_event after insert or update of status on public.payment
  for each row execute function public.payment_log_event();

-- Una devolución o un contracargo se anota como evento y el estado del pago lo refleja:
-- devuelto total si lo devuelto alcanza el monto, parcial si no.
create function public.payment_event_apply_refund()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_payment public.payment;
  v_refunded bigint;
begin
  if new.kind not in ('refund', 'chargeback') then
    return null;
  end if;
  select * into v_payment from public.payment p where p.id = new.payment_id for update;
  select coalesce(sum(e.amount_ars), 0) into v_refunded
  from public.payment_event e
  where e.payment_id = new.payment_id and e.kind in ('refund', 'chargeback');
  update public.payment set status = case
      when new.kind = 'chargeback' then 'charged_back'::public.payment_status
      when v_refunded >= v_payment.amount_ars then 'refunded'::public.payment_status
      else 'partially_refunded'::public.payment_status end
  where id = new.payment_id;
  return null;
end $$;
revoke all on function public.payment_event_apply_refund() from public, anon, authenticated;
create trigger payment_event_apply_refund after insert on public.payment_event
  for each row execute function public.payment_event_apply_refund();

-- ---------------------------------------------------------------- permisos
-- Solo se escriben desde el servidor (service role / funciones); el staff del comercio los lee.
alter table public.payment enable row level security;
alter table public.payment_event enable row level security;
revoke all on public.payment, public.payment_event from anon, authenticated;
grant select on public.payment, public.payment_event to authenticated;
create policy payment_select on public.payment for select to authenticated
  using (public.is_business_staff(business_id));
create policy payment_event_select on public.payment_event for select to authenticated
  using (public.is_business_staff(business_id));
