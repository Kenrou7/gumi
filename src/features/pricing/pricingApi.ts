import { PACK_LIMIT_MESSAGE } from '@/features/plans/planLogic';
import { track } from '@/lib/analytics/analytics';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

export type PriceOption = {
  id: string;
  kind: 'single' | 'pack';
  quantity: number;
  priceArs: number;
  /** Days a pack stays valid after buying it; null for the single class. */
  validityDays: number | null;
  active: boolean;
  name: string;
  /** Short text such as "Válido de lunes a viernes"; a pack with conditions is special. */
  conditions: string | null;
  isSpecial: boolean;
  /** How many people one credit covers (2 for a couple pack). */
  peoplePerClass: number;
};

export type PackValues = {
  name: string;
  conditions: string | null;
  quantity: number;
  priceArs: number;
  validityDays: number;
  peoplePerClass: number;
};

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

const COLUMNS =
  'id, kind, quantity, price_ars, validity_days, active, name, conditions, is_special, people_per_class';

type Row = {
  id: string;
  kind: 'single' | 'pack';
  quantity: number;
  price_ars: number;
  validity_days: number | null;
  active?: boolean;
  name: string;
  conditions: string | null;
  is_special: boolean | null;
  people_per_class: number;
};

function toOption(row: Row): PriceOption {
  return {
    id: row.id,
    kind: row.kind,
    quantity: row.quantity,
    priceArs: row.price_ars,
    validityDays: row.validity_days,
    active: row.active ?? true,
    name: row.name,
    conditions: row.conditions,
    isSpecial: row.is_special ?? false,
    peoplePerClass: row.people_per_class,
  };
}

/** Everything the teacher configured (active or not): the single price first, then packs in order. */
export async function loadPriceOptions(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<PriceOption[]> {
  const { data, error } = await client
    .from('price_option')
    .select(COLUMNS)
    .eq('business_id', businessId)
    .order('position', { ascending: true });
  throwIfError(error);
  const options = (data ?? []).map(toOption);
  // The single class goes first whatever its position.
  return [
    ...options.filter((o) => o.kind === 'single'),
    ...options.filter((o) => o.kind === 'pack'),
  ];
}

/** Active prices shown on the shop's public page. Works without a session. */
export async function loadPublicPrices(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PriceOption[]> {
  const { data, error } = await client.rpc('get_public_prices', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => toOption(row));
}

/** Creates or updates the single-class price (one per shop). */
export async function saveSinglePrice(
  client: TypedSupabaseClient,
  businessId: string,
  existingId: string | null,
  priceArs: number,
): Promise<void> {
  const query = existingId
    ? client.from('price_option').update({ price_ars: priceArs }).eq('id', existingId)
    : client.from('price_option').insert({
        business_id: businessId,
        kind: 'single',
        quantity: 1,
        price_ars: priceArs,
        name: 'Clase suelta',
      });
  const { error } = await query;
  throwIfError(error);
}

/** Creates a pack (existingId null) or edits one. */
export async function savePack(
  client: TypedSupabaseClient,
  businessId: string,
  existingId: string | null,
  values: PackValues,
): Promise<void> {
  const columns = {
    name: values.name,
    conditions: values.conditions,
    quantity: values.quantity,
    price_ars: values.priceArs,
    validity_days: values.validityDays,
    people_per_class: values.peoplePerClass,
  };
  const query = existingId
    ? client.from('price_option').update(columns).eq('id', existingId)
    : client.from('price_option').insert({ business_id: businessId, kind: 'pack', ...columns });
  const { error } = await query;
  throwIfError(error);
  if (!existingId) track({ name: 'pack_created' });
}

export async function setOptionActive(
  client: TypedSupabaseClient,
  id: string,
  active: boolean,
): Promise<void> {
  const { error } = await client.from('price_option').update({ active }).eq('id', id);
  throwIfError(error);
}

/** Saves the new order of the packs (ids of all of them, first to last) in one transaction. */
export async function reorderPacks(
  client: TypedSupabaseClient,
  businessId: string,
  orderedIds: string[],
): Promise<void> {
  const { error } = await client.rpc('reorder_price_options', {
    p_business_id: businessId,
    p_ids: orderedIds,
  });
  throwIfError(error);
}

/** Ids of the shop's packs that were bought or wait for a payment: those cannot be deleted. */
export async function loadSoldOptionIds(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<Set<string>> {
  const { data, error } = await client.rpc('get_sold_price_option_ids', {
    p_business_id: businessId,
  });
  throwIfError(error);
  return new Set(data ?? []);
}

/** Deletes a pack that was never sold (the database refuses otherwise: deactivate it instead). */
export async function deletePack(client: TypedSupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('delete_price_option', { p_option_id: id });
  throwIfError(error);
}

/** Spanish message for a failed save; the constraint name says which field was rejected. */
export function priceErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('pack_limit_reached')) return PACK_LIMIT_MESSAGE;
  if (message.includes('option_sold')) {
    return 'Este pack ya se vendió, no se puede borrar. Desactivalo para que no se vea.';
  }
  if (message.includes('price_option_name_length')) {
    return 'El nombre del pack tiene hasta 40 caracteres.';
  }
  if (message.includes('price_option_conditions_length')) {
    return 'Las condiciones tienen hasta 200 caracteres.';
  }
  return 'No pudimos guardar el precio. Probá de nuevo.';
}
