import { creditsLabel, DEFAULT_PACK_DAYS, MAX_ADJUST_CREDITS, MAX_PACK_DAYS } from './teacherLogic';

/** Smallest and biggest change allowed: the balance never goes negative. */
export function deltaBounds(balance: number): { min: number; max: number } {
  return { min: balance > 0 ? -balance : 0, max: MAX_ADJUST_CREDITS };
}

/** One tap of + or −: crosses 0 in both directions and stays within the bounds. */
export function stepDelta(current: number, step: 1 | -1, balance: number): number {
  const { min, max } = deltaBounds(balance);
  return Math.min(Math.max(current + step, min), max);
}

export type AdjustSign = 'add' | 'remove' | 'none';

export function adjustSign(delta: number): AdjustSign {
  if (delta > 0) return 'add';
  return delta < 0 ? 'remove' : 'none';
}

/** "Tiene 5" / "Va a tener 8": the two halves of the before → after line. */
export function beforeAfter(balance: number, delta: number): { before: string; after: string } {
  return { before: `Tiene ${balance}`, after: `Va a tener ${balance + delta}` };
}

/** "Sumás 3" / "Quitás 2" / "Sin cambios". */
export function deltaSummary(delta: number): string {
  if (delta > 0) return `Sumás ${delta}`;
  return delta < 0 ? `Quitás ${-delta}` : 'Sin cambios';
}

/** Text of the main button: "Sumar 3 créditos" / "Quitar 1 crédito". */
export function submitLabel(delta: number): string {
  if (delta > 0) return `Sumar ${creditsLabel(delta)}`;
  return delta < 0 ? `Quitar ${creditsLabel(-delta)}` : 'Sumar o quitar';
}

function shortDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('es-AR', { timeZone, day: 'numeric', month: 'numeric' }).format(
    date,
  );
}

/** Next expiry of the current balance: "Vencen el 15/1" or "Sin créditos vigentes". */
export function nextExpiryText(
  balance: number,
  nextExpiry: string | null,
  timeZone: string,
): string {
  if (balance <= 0 || !nextExpiry) return 'Sin créditos vigentes';
  return `Vencen el ${shortDate(new Date(nextExpiry), timeZone)}`;
}

/** Date the new credits expire for a number of days: "Vencen el 26/1"; empty if days is not valid. */
export function newExpiryText(days: string, now: Date, timeZone: string): string {
  const count = /^\d+$/.test(days.trim()) ? Number(days) : NaN;
  if (!(count >= 1 && count <= MAX_PACK_DAYS)) return '';
  return `Vencen el ${shortDate(new Date(now.getTime() + count * 86_400_000), timeZone)}`;
}

export type AdjustDraft = { delta: number; days: string; note: string };
export type AdjustResult = {
  value?: { delta: number; note: string; days: number };
  errors: { delta?: string; days?: string; note?: string };
};

/** Days only matter when adding; the reason is only mandatory when removing. */
export function validateAdjustment(draft: AdjustDraft, balance: number): AdjustResult {
  const { delta } = draft;
  const note = draft.note.trim();
  if (delta === 0) return { errors: { delta: 'Elegí cuántos créditos sumar o quitar.' } };
  if (delta < 0) {
    if (-delta > balance) return { errors: { delta: `Solo tiene ${creditsLabel(balance)}.` } };
    if (note === '') return { errors: { note: 'Contanos el motivo.' } };
    return { value: { delta, note, days: DEFAULT_PACK_DAYS }, errors: {} };
  }
  const text = draft.days.trim();
  const days = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!(days >= 1 && days <= MAX_PACK_DAYS)) {
    return { errors: { days: `Poné un número de días de 1 a ${MAX_PACK_DAYS}.` } };
  }
  return { value: { delta, note, days }, errors: {} };
}
