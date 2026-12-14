import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { normalizeWhatsapp, type PaymentDraft } from './paymentLogic';

export type PaymentInfo = {
  paymentKey: string;
  holderName: string;
  /** Stored as "549" + 10 digits. */
  whatsapp: string;
  instructions: string;
};

type Row = {
  payment_key: string;
  holder_name: string;
  whatsapp: string;
  instructions: string | null;
};

function toInfo(row: Row): PaymentInfo {
  return {
    paymentKey: row.payment_key,
    holderName: row.holder_name,
    whatsapp: row.whatsapp,
    instructions: row.instructions ?? '',
  };
}

/** The teacher's saved data, or null when nothing was saved yet. */
export async function loadPaymentInfo(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<PaymentInfo | null> {
  const { data, error } = await client
    .from('payment_info')
    .select('payment_key, holder_name, whatsapp, instructions')
    .eq('business_id', businessId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toInfo(data) : null;
}

/** For a student of the shop who is about to pay; null when the teacher has not set it up. */
export async function loadPaymentInfoForStudent(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<PaymentInfo | null> {
  const { data, error } = await client.rpc('get_payment_info', { p_business_id: businessId });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return row ? toInfo(row) : null;
}

/** Where to transfer, shown in the booking summary before the student is a member; null when not set up. */
export async function loadCheckoutPaymentInfo(
  client: TypedSupabaseClient,
  slug: string,
): Promise<PaymentInfo | null> {
  const { data, error } = await client.rpc('get_checkout_payment_info', { p_slug: slug });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return row ? toInfo(row) : null;
}

/** Creates or replaces the shop's data (one row per shop). */
export async function savePaymentInfo(
  client: TypedSupabaseClient,
  businessId: string,
  draft: PaymentDraft,
): Promise<void> {
  const whatsapp = normalizeWhatsapp(draft.whatsapp);
  if (!whatsapp) throw new Error('invalid_whatsapp');
  const instructions = draft.instructions.trim();
  const { error } = await client.from('payment_info').upsert({
    business_id: businessId,
    payment_key: draft.paymentKey.trim(),
    holder_name: draft.holderName.trim(),
    whatsapp,
    instructions: instructions === '' ? null : instructions,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}
