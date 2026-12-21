import type { PackValues, PriceOption } from './pricingApi';
import {
  DEFAULT_VALIDITY_DAYS,
  defaultPackName,
  parseWholeNumber,
  type PackDraft,
} from './pricingLogic';

/** The form's starting values: the pack being edited, or an empty one. */
export function initialDraft(pack: PriceOption | null): PackDraft {
  if (!pack) {
    return {
      name: '',
      conditions: '',
      quantity: '',
      price: '',
      validityDays: String(DEFAULT_VALIDITY_DAYS),
      peoplePerClass: '1',
    };
  }
  return {
    name: pack.name,
    conditions: pack.conditions ?? '',
    quantity: String(pack.quantity),
    price: String(pack.priceArs),
    validityDays: String(pack.validityDays ?? DEFAULT_VALIDITY_DAYS),
    peoplePerClass: String(pack.peoplePerClass),
  };
}

/** A validated draft turned into what gets saved (an empty name becomes "Pack de n"). */
export function draftToValues(draft: PackDraft): PackValues {
  const quantity = parseWholeNumber(draft.quantity) ?? 0;
  return {
    name: draft.name.trim() || defaultPackName(quantity),
    conditions: draft.conditions.trim() || null,
    quantity,
    priceArs: parseWholeNumber(draft.price) ?? 0,
    validityDays: parseWholeNumber(draft.validityDays) ?? 0,
    peoplePerClass: parseWholeNumber(draft.peoplePerClass) ?? 1,
  };
}

/** True when the teacher changed something (asks before discarding on dismiss). */
export function isDraftDirty(draft: PackDraft, pack: PriceOption | null): boolean {
  const start = initialDraft(pack);
  return (Object.keys(start) as (keyof PackDraft)[]).some((key) => start[key] !== draft[key]);
}
