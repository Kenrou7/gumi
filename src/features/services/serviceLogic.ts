import { parseWholeNumber, validatePrice } from '@/features/pricing/pricingLogic';

export const MAX_SERVICE_NAME_LENGTH = 60;
export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 480;
/** Durations go in blocks of 5 minutes (matches the database check). */
export const DURATION_STEP_MINUTES = 5;
export const DEFAULT_DURATION_MINUTES = 60;
export const MAX_PREP_MINUTES = 120;
export const SLOT_STEP_OPTIONS = [15, 30] as const;
export type SlotStep = (typeof SLOT_STEP_OPTIONS)[number];

/** "90" → "1 h 30 min", "60" → "1 h", "45" → "45 min". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export type ServiceDraft = {
  name: string;
  durationMinutes: string;
  price: string;
};
export type ServiceErrors = Partial<Record<keyof ServiceDraft, string>>;

export type ServiceInput = { name: string; durationMinutes: number; priceArs: number };

/** Form checks for a service. The database repeats them (and the unique name) as the last word. */
export function validateService(draft: ServiceDraft): ServiceErrors {
  const errors: ServiceErrors = {};
  const name = draft.name.trim();
  if (name.length === 0) errors.name = 'Poné el nombre del servicio.';
  else if (name.length > MAX_SERVICE_NAME_LENGTH) {
    errors.name = `El nombre tiene hasta ${MAX_SERVICE_NAME_LENGTH} caracteres.`;
  }
  const minutes = parseWholeNumber(draft.durationMinutes);
  if (
    minutes === null ||
    minutes < MIN_DURATION_MINUTES ||
    minutes > MAX_DURATION_MINUTES ||
    minutes % DURATION_STEP_MINUTES !== 0
  ) {
    errors.durationMinutes = `La duración va de ${MIN_DURATION_MINUTES} a ${MAX_DURATION_MINUTES} minutos, de a ${DURATION_STEP_MINUTES}.`;
  }
  const price = validatePrice(draft.price);
  if (price) errors.price = price;
  return errors;
}

/** A validated draft as what gets saved. */
export function draftToInput(draft: ServiceDraft): ServiceInput {
  return {
    name: draft.name.trim(),
    durationMinutes: parseWholeNumber(draft.durationMinutes) ?? 0,
    priceArs: parseWholeNumber(draft.price) ?? 0,
  };
}

export type SchedulingRulesDraft = { prepMinutes: string; slotStep: SlotStep };
export type SchedulingRulesErrors = Partial<Record<'prepMinutes', string>>;

export function validateSchedulingRules(draft: SchedulingRulesDraft): SchedulingRulesErrors {
  const minutes = parseWholeNumber(draft.prepMinutes);
  if (minutes === null || minutes > MAX_PREP_MINUTES) {
    return { prepMinutes: `La preparación va de 0 a ${MAX_PREP_MINUTES} minutos.` };
  }
  return {};
}
