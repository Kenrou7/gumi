import { phrase, type Word } from '@/features/vocabulary/vocabulary';
import { track } from '@/lib/analytics/analytics';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

import type { ClassRef, PlanLine } from './checkoutLogic';

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export type PaymentRequestResult = {
  /** Null when the credits covered every class. */
  requestId: string | null;
  confirmed: number;
  pending: number;
};

/** Books several classes at once; what the credits don't cover is left pending until the payment. */
export async function createPaymentRequest(
  client: TypedSupabaseClient,
  sessionIds: string[],
  lines: Pick<PlanLine, 'optionId' | 'count'>[],
): Promise<PaymentRequestResult> {
  const { data, error } = await client.rpc('create_payment_request', {
    p_session_ids: sessionIds,
    p_lines: lines.map((line) => ({ option_id: line.optionId, count: line.count })),
  });
  throwIfError(error);
  const row = data?.[0];
  if (!row) throw new Error('unexpected payment request result');
  trackBookings(row.confirmed_count, row.pending_count);
  return { requestId: row.request_id, confirmed: row.confirmed_count, pending: row.pending_count };
}

/** One `booking_created` per booking, like `bookSession`, so PostHog charts count bookings. */
function trackBookings(confirmed: number, pending: number): void {
  for (let i = 0; i < confirmed; i++) {
    track({ name: 'booking_created', properties: { status: 'confirmed' } });
  }
  for (let i = 0; i < pending; i++) {
    track({ name: 'booking_created', properties: { status: 'pending' } });
  }
}

/** Buys one price option without booking anything; returns the request to pay. */
export async function createCreditPurchase(
  client: TypedSupabaseClient,
  slug: string,
  optionId: string,
): Promise<string> {
  const { data, error } = await client.rpc('create_credit_purchase', {
    p_slug: slug,
    p_option_id: optionId,
  });
  throwIfError(error);
  if (!data) throw new Error('unexpected credit purchase result');
  return data;
}

/** Purchase lines as saved in a request (a snapshot: later price changes don't touch them). */
export type SavedLine = Pick<PlanLine, 'kind' | 'quantity' | 'count' | 'name'>;

export type OpenPaymentRequest = {
  requestId: string;
  totalArs: number;
  lines: SavedLine[];
  classes: ClassRef[];
  studentName: string;
  paymentKey: string;
  holderName: string;
  /** "549" + 10 digits. */
  whatsapp: string;
  instructions: string;
};

type LineJson = {
  kind: 'single' | 'pack';
  quantity: number;
  count: number;
  name?: string;
  people_per_class?: number;
};

/** A pack for several people keeps its own name ("Pack Pareja") on the receipt; others read "pack de n". */
export function toSavedLine({
  kind,
  quantity,
  count,
  name,
  people_per_class,
}: LineJson): SavedLine {
  const forSeveral = (people_per_class ?? 1) > 1;
  return forSeveral && name ? { kind, quantity, count, name } : { kind, quantity, count };
}
type ClassJson = { title: string; starts_at: string };

/** Payments the signed-in student still has to make at this shop (newest first). */
export async function loadMyPaymentRequests(
  client: TypedSupabaseClient,
  slug: string,
): Promise<OpenPaymentRequest[]> {
  const { data, error } = await client.rpc('get_my_payment_requests', { p_slug: slug });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    requestId: row.request_id,
    totalArs: row.total_ars,
    lines: (row.lines as LineJson[]).map(toSavedLine),
    classes: ((row.sessions ?? []) as ClassJson[]).map((c) => ({
      title: c.title,
      startsAt: c.starts_at,
    })),
    studentName: row.student_name,
    paymentKey: row.payment_key,
    holderName: row.holder_name,
    whatsapp: row.whatsapp,
    instructions: row.instructions ?? '',
  }));
}

export type TeacherPaymentRequest = {
  requestId: string;
  fullName: string;
  avatarPath: string | null;
  totalArs: number;
  lines: SavedLine[];
  classes: ClassRef[];
};

/** Payments waiting for the teacher to confirm. */
export async function loadPendingPayments(
  client: TypedSupabaseClient,
  businessId: string,
): Promise<TeacherPaymentRequest[]> {
  const { data, error } = await client.rpc('get_pending_payment_requests', {
    p_business_id: businessId,
  });
  throwIfError(error);
  return (data ?? []).map((row) => ({
    requestId: row.request_id,
    fullName: row.full_name,
    avatarPath: row.avatar_path,
    totalArs: row.total_ars,
    lines: (row.lines as LineJson[]).map(toSavedLine),
    classes: ((row.bookings ?? []) as ClassJson[]).map((b) => ({
      title: b.title,
      startsAt: b.starts_at,
    })),
  }));
}

export async function confirmPayment(
  client: TypedSupabaseClient,
  requestId: string,
): Promise<void> {
  const { error } = await client.rpc('confirm_payment_request', { p_request_id: requestId });
  throwIfError(error);
}

export async function rejectPayment(client: TypedSupabaseClient, requestId: string): Promise<void> {
  const { error } = await client.rpc('reject_payment_request', { p_request_id: requestId });
  throwIfError(error);
}

const PAYMENT_ERRORS: Record<string, string> = {
  payment_info_missing:
    'El comercio todavía no cargó cómo cobrar. Escribile para coordinar el pago.',
  business_not_ready: 'Este comercio todavía no abrió las reservas.',
  invalid_lines: 'Los precios cambiaron. Revisá el resumen y probá de nuevo.',
  payment_not_needed: 'Tus créditos alcanzan: no hace falta pagar. Revisá el resumen.',
  payment_required: 'Elegí cómo pagar l{a/o} {word} que no cubren tus créditos.',
  invalid_sessions: 'Revisá l{a/o} {word} que elegiste y probá de nuevo.',
  purchase_pending:
    'Ya tenés una compra pendiente de confirmar. Esperá a que el comercio la confirme.',
  request_not_found: 'No encontramos ese pedido.',
  not_pending: 'Ese pedido ya estaba resuelto.',
  nothing_pending: 'L{a/o} {word} de este pedido ya se liberaron: no hay nada para confirmar.',
};

/** Spanish message for a failed payment-request call; falls back to `fallback`. */
export function paymentErrorMessage(error: unknown, fallback: string, word: Word): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(PAYMENT_ERRORS).find((key) => message.includes(key));
  return (code && phrase(PAYMENT_ERRORS[code] ?? fallback, word, 2)) || fallback;
}
