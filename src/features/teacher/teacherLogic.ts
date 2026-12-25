import { phrase, type Word } from '@/features/vocabulary/vocabulary';
export const DEFAULT_PACK_DAYS = 30;
export const DEFAULT_PACK_QUANTITY = 4;
const MAX_CREDITS = 500;
const MAX_DAYS = 730;

/** A whole number within bounds, or null when the text is not one. */
function parseInteger(raw: string, min: number, max: number): number | null {
  const text = raw.trim();
  if (!/^[+-]?\d+$/.test(text)) return null;
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

export type PackDraft = { quantity: string; days: string };
/** `people`: people per class of the pack being loaded (1 unless it is a couple/group pack). */
export type PackInput = { quantity: number; days: number; people?: number };

export function validatePack(draft: PackDraft): {
  value?: PackInput;
  errors: Partial<Record<keyof PackDraft, string>>;
} {
  const quantity = parseInteger(draft.quantity, 1, MAX_CREDITS);
  const days = parseInteger(draft.days, 1, MAX_DAYS);
  const errors: Partial<Record<keyof PackDraft, string>> = {};
  if (quantity === null) errors.quantity = `Poné un número de 1 a ${MAX_CREDITS}.`;
  if (days === null) errors.days = `Poné un número de días de 1 a ${MAX_DAYS}.`;
  if (quantity === null || days === null) return { errors };
  return { value: { quantity, days }, errors };
}

export type AdjustmentInput = { delta: number; note: string };

export const MAX_ADJUST_CREDITS = MAX_CREDITS;

/** The − [n] + stepper: stays within 1 and `max`. */
export function stepQuantity(current: number, step: 1 | -1, max: number): number {
  return Math.min(Math.max(current + step, 1), Math.max(max, 1));
}

export type AddCreditsDraft = { quantity: number; days: string; note: string };

/** Adding: a whole quantity and the days until expiry; the reason is optional. */
export function validateAddCredits(draft: AddCreditsDraft): {
  value?: { adjustment: AdjustmentInput; days: number };
  errors: { days?: string };
} {
  const days = parseInteger(draft.days, 1, MAX_DAYS);
  if (days === null) return { errors: { days: `Poné un número de días de 1 a ${MAX_DAYS}.` } };
  return {
    value: { adjustment: { delta: draft.quantity, note: draft.note.trim() }, days },
    errors: {},
  };
}

export type RemoveCreditsDraft = { quantity: number; note: string };

/** Removing: can't take more than the balance and the reason is mandatory. */
export function validateRemoveCredits(
  draft: RemoveCreditsDraft,
  balance: number,
): { value?: AdjustmentInput; errors: { quantity?: string; note?: string } } {
  const errors: { quantity?: string; note?: string } = {};
  if (draft.quantity > balance) errors.quantity = `Solo tiene ${creditsLabel(balance)}.`;
  const note = draft.note.trim();
  if (note === '') errors.note = 'Contanos el motivo.';
  if (errors.quantity || errors.note) return { errors };
  return { value: { delta: -draft.quantity, note }, errors };
}

/** "¿Quitarle 2 créditos a Ana? Le queda 1." */
export function removalConfirmation(name: string, quantity: number, balance: number): string {
  const left = balance - quantity;
  const remaining = left === 1 ? 'Le queda 1.' : `Le quedan ${left}.`;
  return `¿Quitarle ${creditsLabel(quantity)} a ${name}? ${remaining}`;
}

// Templates: `phrase` fills in the word of what is booked (clase, turno, sesión…).
const TEACHER_ERRORS: Record<string, string> = {
  not_pending: 'Esa solicitud ya estaba resuelta.',
  session_past: '{Esa/Ese} {word} ya pasó.',
  session_cancelled: '{Esa/Ese} {word} fue cancelad{a/o}.',
  already_booked: 'Esa persona ya tiene lugar en {la/el} {word}.',
  no_credits: 'No tiene créditos. Cargale un pack primero.',
  insufficient_credits: 'No tiene tantos créditos para restar.',
  not_a_member: 'Esa persona no está en tu comercio.',
  session_not_started: 'La asistencia se marca cuando empieza {la/el} {word}.',
  not_markable: 'Esa reserva no se puede marcar.',
};

export function describeTeacherError(error: unknown, word: Word): string {
  const message = error instanceof Error ? error.message : '';
  return phrase(TEACHER_ERRORS[message] ?? 'No pudimos hacerlo. Probá de nuevo.', word);
}

type RosterStatus = 'pending' | 'confirmed' | 'attended' | 'no_show';

/**
 * The words next to a name in the class list. Bookings come in booking order, so the ones
 * beyond the capacity (pending ones don't take a spot yet) are the teacher's over-capacity adds.
 */
export function rosterStatusLabels(
  entries: { status: RosterStatus; seats?: number }[],
  capacity: number,
): string[] {
  let taken = 0;
  return entries.map(({ status, seats = 1 }) => {
    if (status === 'pending') return 'Pendiente de pack';
    taken += seats;
    if (status === 'attended') return 'Presente';
    if (status === 'no_show') return 'Ausente';
    return taken > capacity ? 'Sobrecupo' : 'Confirmada';
  });
}

/** "Ana P." / "Ana P. + Juan" / "Ana P. + 1 más" (a second place with no name). */
export function bookingWho(fullName: string, seats: number, companionName: string | null): string {
  if (companionName) return `${fullName} + ${companionName}`;
  return seats > 1 ? `${fullName} + ${seats - 1} más` : fullName;
}

/** "2 lugares" for a booking that takes more than one; null for the usual single place. */
export function seatsLabel(seats: number): string | null {
  return seats > 1 ? `${seats} lugares` : null;
}

/** "3 créditos" / "1 crédito". */
export function creditsLabel(credits: number): string {
  return `${credits} ${credits === 1 ? 'crédito' : 'créditos'}`;
}

/** "Sumaste 4 créditos a Ana. Se confirmaron 2 reservas pendientes (jue 18:00, sáb 10:00)." */
export function addCreditsMessage(
  name: string,
  quantity: number,
  confirmedStarts: string[],
): string {
  const base = `Sumaste ${creditsLabel(quantity)} a ${name}.`;
  if (confirmedStarts.length === 0) return base;
  const count = confirmedStarts.length;
  const noun =
    count === 1 ? 'Se confirmó 1 reserva pendiente' : `Se confirmaron ${count} reservas pendientes`;
  return `${base} ${noun} (${confirmedStarts.join(', ')}).`;
}

/** One thing the teacher can load when approving: a shop price (single class or pack). */
export type ApprovalOption = {
  id: string;
  label: string;
  quantity: number;
  days: number;
  people: number;
};

type ApprovalPrice = {
  id: string;
  kind: 'single' | 'pack';
  quantity: number;
  priceArs: number;
  validityDays: number | null;
  active: boolean;
  name: string;
  peoplePerClass: number;
};

/** "Clase suelta $ 30.000" / "Pack de 4 $ 110.000" (each with its own name), active prices only; the single class goes first. */
export function approvalOptions(
  prices: ApprovalPrice[],
  formatPrice: (amount: number) => string,
): ApprovalOption[] {
  const active = prices.filter((price) => price.active);
  const ordered = [
    ...active.filter((price) => price.kind === 'single'),
    ...active.filter((price) => price.kind === 'pack'),
  ];
  return ordered.map((price) => ({
    id: price.id,
    label: `${price.name} ${formatPrice(price.priceArs)}`,
    quantity: price.quantity,
    days: price.validityDays ?? DEFAULT_PACK_DAYS,
    people: price.peoplePerClass,
  }));
}

/** What is loaded when the teacher doesn't pick: the single price, else the first price, else 1 credit. */
export function defaultApproval(options: ApprovalOption[]): ApprovalOption {
  return (
    options[0] ?? {
      id: 'default',
      label: 'Un crédito',
      quantity: 1,
      days: DEFAULT_PACK_DAYS,
      people: 1,
    }
  );
}

/** "Al aprobar le cargás 1 crédito (vence en 30 días) y se confirma esta clase." */
export function approvalSummary(pack: PackInput, word: Word): string {
  const days = pack.days === 1 ? '1 día' : `${pack.days} días`;
  const credits = `${creditsLabel(pack.quantity)} (vence en ${days})`;
  return phrase(`Al aprobar le cargás ${credits} y se confirma est{a/e} {word}.`, word);
}

/** "Tiene 0 créditos" / "Tiene 1 crédito". */
export function balanceLabel(credits: number): string {
  return `Tiene ${creditsLabel(credits)}`;
}
