import { APP_TIME_ZONE } from '@/config/locale';
import type { Coordinates } from '@/features/business/locationLogic';

export type MyBusiness = {
  businessId: string;
  slug: string;
  name: string;
  credits: number;
  upcomingBookings: number;
  /** The shop has prices loaded, so the student can buy credits. */
  hasPrices: boolean;
  logoPath: string | null;
  address: string | null;
  /** Confirmed point of the address; null when the shop never confirmed one. */
  location: Coordinates | null;
  /** When the soonest-expiring pack that still has credits runs out (ISO), if any. */
  nextExpiry: string | null;
  /** Tags the shop put on itself, alphabetical. */
  tags: string[];
};

export type LedgerReason =
  'pack_load' | 'booking' | 'cancel_refund' | 'late_cancel' | 'manual_adjustment' | 'expiration';

export type CreditEntry = {
  entryId: string;
  createdAt: string;
  delta: number;
  reason: LedgerReason;
  note: string | null;
  sessionTitle: string | null;
};

const REASON_LABELS: Record<LedgerReason, string> = {
  pack_load: 'Carga de créditos',
  booking: 'Reserva',
  cancel_refund: 'Devolución por cancelación',
  late_cancel: 'Cancelación fuera de plazo',
  manual_adjustment: 'Ajuste del comercio',
  expiration: 'Créditos vencidos',
};

/** "Reserva · Alfarería" / "Carga de créditos": what a movement was, with the class when it has one. */
export function entryLabel(entry: CreditEntry): string {
  const base = REASON_LABELS[entry.reason];
  return entry.sessionTitle ? `${base} · ${entry.sessionTitle}` : base;
}

/** "+4" / "−1": the sign is always spelled out so it doesn't depend on color. */
export function deltaText(delta: number): string {
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

export function creditsLabel(credits: number): string {
  if (credits === 0) return 'Sin créditos';
  return credits === 1 ? '1 crédito' : `${credits} créditos`;
}

/** "Vencen el 12/1" (Buenos Aires day); null when nothing is about to expire. */
export function expiryLabel(nextExpiry: string | null, credits: number): string | null {
  if (!nextExpiry || credits === 0) return null;
  const day = new Intl.DateTimeFormat('es-AR', {
    timeZone: APP_TIME_ZONE,
    day: 'numeric',
    month: 'numeric',
  }).format(new Date(nextExpiry));
  return `${credits === 1 ? 'Vence' : 'Vencen'} el ${day}`;
}

/** With this many credits or fewer "Comprar" shows on the card; with more it lives only in the ⋮ menu. */
export const BUY_LINK_MAX_CREDITS = 1;

export function showBuyLink(business: MyBusiness): boolean {
  return business.hasPrices && business.credits <= BUY_LINK_MAX_CREDITS;
}

/** What the person loses by leaving, spelled out before they confirm. Never empty. */
export function leaveWarning(business: MyBusiness): string {
  const lines: string[] = [];
  if (business.upcomingBookings > 0) {
    lines.push(
      business.upcomingBookings === 1
        ? 'Se cancela tu reserva futura.'
        : `Se cancelan tus ${business.upcomingBookings} reservas futuras.`,
    );
  }
  if (business.credits > 0) {
    lines.push(
      `Perdés ${creditsLabel(business.credits)} y no se devuelven. Si volvés a sumarte, empezás de cero.`,
    );
  }
  lines.push('Se borra tu historial en este comercio.');
  return lines.join(' ');
}

/** Lowercase and without accents, so "alfareria" matches "Alfarería". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** The shops whose name contains the search text; an empty search keeps them all. */
export function filterMyBusinesses(businesses: MyBusiness[], query: string): MyBusiness[] {
  const needle = fold(query.trim());
  if (needle === '') return businesses;
  return businesses.filter((business) => fold(business.name).includes(needle));
}
