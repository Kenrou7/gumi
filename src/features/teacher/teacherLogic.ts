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
export type PackInput = { quantity: number; days: number };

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

export type AdjustmentDraft = { delta: string; note: string };
export type AdjustmentInput = { delta: number; note: string };

/** Positive adds credits, negative removes them. The reason is mandatory. */
export function validateAdjustment(draft: AdjustmentDraft): {
  value?: AdjustmentInput;
  errors: Partial<Record<keyof AdjustmentDraft, string>>;
} {
  const delta = parseInteger(draft.delta, -MAX_CREDITS, MAX_CREDITS);
  const note = draft.note.trim();
  const errors: Partial<Record<keyof AdjustmentDraft, string>> = {};
  if (delta === null || delta === 0) {
    errors.delta = 'Poné un número distinto de 0, por ejemplo 2 o -1.';
  }
  if (note === '') errors.note = 'Contanos el motivo.';
  if (delta === null || delta === 0 || note === '') return { errors };
  return { value: { delta, note }, errors };
}

const TEACHER_ERRORS: Record<string, string> = {
  not_pending: 'Esa solicitud ya estaba resuelta.',
  session_past: 'Esa clase ya pasó.',
  session_cancelled: 'Esa clase fue cancelada.',
  already_booked: 'Esa persona ya tiene lugar en la clase.',
  no_credits: 'No tiene créditos. Cargale un pack primero.',
  insufficient_credits: 'No tiene tantos créditos para restar.',
  not_a_member: 'Esa persona no es alumna de tu comercio.',
  session_not_started: 'La asistencia se marca cuando empieza la clase.',
  not_markable: 'Esa reserva no se puede marcar.',
};

export function describeTeacherError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return TEACHER_ERRORS[message] ?? 'No pudimos hacerlo. Probá de nuevo.';
}

type RosterStatus = 'pending' | 'confirmed' | 'attended' | 'no_show';

/**
 * The words next to a name in the class list. Bookings come in booking order, so the ones
 * beyond the capacity (pending ones don't take a spot yet) are the teacher's over-capacity adds.
 */
export function rosterStatusLabels(
  entries: { status: RosterStatus }[],
  capacity: number,
): string[] {
  let taken = 0;
  return entries.map(({ status }) => {
    if (status === 'pending') return 'Pendiente de pack';
    taken += 1;
    if (status === 'attended') return 'Presente';
    if (status === 'no_show') return 'Ausente';
    return taken > capacity ? 'Sobrecupo' : 'Confirmada';
  });
}

/** "3 créditos" / "1 crédito". */
export function creditsLabel(credits: number): string {
  return `${credits} ${credits === 1 ? 'crédito' : 'créditos'}`;
}
