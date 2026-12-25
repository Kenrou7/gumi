import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { ServiceInput, SlotStep } from './serviceLogic';

export type Service = ServiceInput & { id: string; active: boolean };

/** How a shop spaces its turns: minutes blocked after each one, and the start-time grid. */
export type SchedulingRules = { prepMinutes: number; slotStep: SlotStep };

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

/** Every service of the shop (active or not), in the order the teacher keeps them. */
export async function loadServices(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<Service[]> {
  const { data, error } = await client
    .from('service')
    .select('id, name, duration_minutes, price_ars, active')
    .eq('business_id', businessId)
    .order('position', { ascending: true });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    durationMinutes: row.duration_minutes,
    priceArs: row.price_ars,
    active: row.active,
  }));
}

/** Creates a service (existingId null) or edits one. */
export async function saveService(
  client: TypedSupabaseClient,
  businessId: string,
  existingId: string | null,
  input: ServiceInput,
): Promise<void> {
  const columns = {
    name: input.name,
    duration_minutes: input.durationMinutes,
    price_ars: input.priceArs,
  };
  const query = existingId
    ? client.from('service').update(columns).eq('id', existingId)
    : client.from('service').insert({ business_id: businessId, ...columns });
  const { error } = await query;
  throwIfError(error);
}

export async function setServiceActive(
  client: TypedSupabaseClient,
  id: string,
  active: boolean,
): Promise<void> {
  const { error } = await client.from('service').update({ active }).eq('id', id);
  throwIfError(error);
}

export async function deleteService(client: TypedSupabaseClient, id: string): Promise<void> {
  const { error } = await client.from('service').delete().eq('id', id);
  throwIfError(error);
}

export async function loadSchedulingRules(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<SchedulingRules> {
  const { data, error } = await client
    .from('business')
    .select('prep_minutes, slot_step_minutes')
    .eq('id', businessId)
    .single();
  throwIfError(error);
  if (!data) throw new Error('El comercio no existe');
  return { prepMinutes: data.prep_minutes, slotStep: data.slot_step_minutes === 15 ? 15 : 30 };
}

export async function saveSchedulingRules(
  client: TypedSupabaseClient,
  businessId: string,
  rules: SchedulingRules,
): Promise<void> {
  const { error } = await client
    .from('business')
    .update({ prep_minutes: rules.prepMinutes, slot_step_minutes: rules.slotStep })
    .eq('id', businessId);
  throwIfError(error);
}

/** Spanish message for a failed save; the constraint name says which rule was broken. */
export function serviceErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('service_name_idx')) return 'Ya tenés un servicio con ese nombre.';
  return 'No pudimos guardar el servicio. Probá de nuevo.';
}
