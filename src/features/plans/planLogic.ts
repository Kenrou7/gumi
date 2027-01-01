import type { PlanStatus } from './planApi';

/** Limits and prices come from the database; this file only words them. */

const PRICE = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});

export function formatPlanPrice(priceArs: number): string {
  return priceArs === 0 ? 'Gratis' : `${PRICE.format(priceArs)}/mes`;
}

/** "Hasta 30 clientes activos" / "Clientes ilimitados". */
export function clientLimitLabel(max: number | null): string {
  return max === null ? 'Clientes activos ilimitados' : `Hasta ${max} clientes activos`;
}

export function packLimitLabel(max: number | null): string {
  if (max === null) return 'Packs ilimitados';
  return max === 1 ? 'Clase suelta y 1 pack' : `Clase suelta y hasta ${max} packs`;
}

/** Clients the business can still add before its limit; null when it has no limit. */
export function clientsLeft(status: PlanStatus): number | null {
  if (status.maxActiveMembers === null) return null;
  return Math.max(status.maxActiveMembers - status.activeClients, 0);
}

export type PlanNotice = 'none' | 'near' | 'over-hidden' | 'over-soft';

/**
 * Which notice the panel shows. Over the limit in a plan with a hard limit (Gratis) the business is
 * out of Explorar and stays so until it is back inside; over it in a plan with a soft limit
 * (Intermedio) it only gets the invitation to the next plan.
 */
export function planNotice(status: PlanStatus): PlanNotice {
  if (!status.enabled) return 'none';
  if (status.state === 'over') return status.exhibited ? 'over-soft' : 'over-hidden';
  return status.state === 'near' ? 'near' : 'none';
}

export function nearLimitMessage(status: PlanStatus): string {
  const left = clientsLeft(status) ?? 0;
  const next = status.planCode === 'intermediate' ? 'al plan Alto' : '';
  const clients = left === 1 ? 'cliente más' : 'clientes más';
  return (
    `Estás por llegar al límite de clientes. Solo podés tener ${left} ${clients}. ` +
    `¡Suscribite ${next ? `${next} ` : ''}para seguir aprovechando al máximo Gumi!`
  );
}

export const HIDDEN_MESSAGE =
  'Tu comercio no está exhibido: no aparece en Explorar ni en el mapa y no suma clientes nuevos. Los que ya tenés siguen reservando.';

export const SOFT_OVER_MESSAGE =
  'Pasaste el límite de clientes de tu plan. Pasate al plan Alto para seguir creciendo sin tope.';

/** What happens at the limit; shown by "¿Qué pasa si no me uno?". */
export function consequences(status: PlanStatus): string[] {
  const list =
    status.planCode === 'intermediate'
      ? ['Tu comercio sigue en Explorar y en el mapa.', 'Te vamos a invitar al plan Alto.']
      : [
          'Tu comercio sale de Explorar y del mapa.',
          'No suma clientes nuevos hasta volver a estar dentro del límite.',
          'Los clientes que ya tenés siguen reservando.',
          'No podés crear packs nuevos si superás el límite de tu plan.',
        ];
  return list;
}

const DAY_MS = 86_400_000;

/** Whole days left of the trial (at least 1 while it runs), or null when none is running. */
export function trialDaysLeft(trialEndsAt: string | null, now: Date): number | null {
  if (!trialEndsAt) return null;
  const left = new Date(trialEndsAt).getTime() - now.getTime();
  return left > 0 ? Math.ceil(left / DAY_MS) : null;
}

/** Small tag for the panel header; null when the plan is not the free one. */
export function planChipLabel(status: PlanStatus, now: Date): string | null {
  if (!status.enabled) return null;
  const days = trialDaysLeft(status.trialEndsAt, now);
  if (days !== null) return `Prueba premium · ${days} ${days === 1 ? 'día' : 'días'}`;
  if (status.planCode !== 'free') return null;
  return status.trialAvailable ? 'Gratis · Probá premium' : 'Gratis';
}

const SNOOZE_KEY_PREFIX = 'gumi.planNoticeSnoozedAt.';

export function snoozeKey(businessId: string): string {
  return `${SNOOZE_KEY_PREFIX}${businessId}`;
}

/** The "near the limit" notice comes back every `everyDays` days after being closed. */
export function isSnoozed(snoozedAt: string | null, everyDays: number, now: Date): boolean {
  if (!snoozedAt) return false;
  const since = now.getTime() - Number(snoozedAt);
  return Number.isFinite(since) && since < everyDays * DAY_MS;
}

const TRIAL_ERRORS: Record<string, string> = {
  consent_required: 'Tenés que aceptar para empezar la prueba.',
  trial_already_used: 'Este comercio ya usó su prueba de 14 días.',
  trial_not_available: 'La prueba es solo para el plan Gratis.',
  plans_disabled: 'Los planes todavía no están disponibles.',
};

export function trialErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  const code = Object.keys(TRIAL_ERRORS).find((key) => message.includes(key));
  return (code && TRIAL_ERRORS[code]) || 'No pudimos empezar la prueba. Probá de nuevo.';
}

export const PACK_LIMIT_MESSAGE =
  'Llegaste al límite de packs de tu plan. Pasate a un plan mayor para crear más.';
