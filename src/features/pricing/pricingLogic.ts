import { phrase, wordFor, type Word } from '@/features/vocabulary/vocabulary';

export const PACK_MIN_QUANTITY = 2;
export const PACK_MAX_QUANTITY = 100;
export const DEFAULT_VALIDITY_DAYS = 30;
export const MAX_VALIDITY_DAYS = 365;
export const MAX_PRICE_ARS = 100_000_000;
export const MAX_NAME_LENGTH = 40;
export const MAX_CONDITIONS_LENGTH = 200;
export const MAX_PEOPLE_PER_CLASS = 10;

/** Name a pack gets when the teacher leaves it empty. */
export function defaultPackName(quantity: number): string {
  return `Pack de ${quantity}`;
}

/**
 * The name to show for a pack. The single price is stored as "Clase suelta" (a fixed word in the
 * database), so it is rebuilt from the shop's own word; the others keep the name the teacher gave.
 */
export function packName(pack: { kind: 'single' | 'pack'; name: string }, word: Word): string {
  return pack.kind === 'single' ? phrase('{Word} {suelta/suelto}', word) : pack.name;
}

/** Argentine pesos with dot thousands separator: 110000 → "$ 110.000". Done by hand so it never depends on the device's ICU data. */
export function formatArs(amount: number): string {
  const digits = String(Math.round(Math.abs(amount)));
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}$ ${grouped}`;
}

/** "2 personas por clase" for a couple/group pack, null for an ordinary one. */
export function peopleLabel(peoplePerClass: number, word: Word): string | null {
  return peoplePerClass > 1 ? `${peoplePerClass} personas por ${word.singular}` : null;
}

/** What each class costs per person inside a pack, in whole pesos. 4 classes × 2 people = 8 class-seats. */
export function pricePerClass(totalPrice: number, quantity: number, peoplePerClass = 1): number {
  return Math.round(totalPrice / (quantity * peoplePerClass));
}

/** "por clase", or "por clase por persona" in a couple/group pack so the price isn't misread. */
export function perClassLabel(peoplePerClass: number, word: Word): string {
  return peoplePerClass > 1 ? `por ${word.singular} por persona` : `por ${word.singular}`;
}

/** Whole-number % saved per class-seat versus the single price; null when there is nothing to show. */
export function savingsPercent(
  singlePrice: number | null,
  totalPrice: number,
  quantity: number,
  peoplePerClass = 1,
): number | null {
  if (singlePrice === null || singlePrice <= 0) return null;
  const percent = Math.round((1 - totalPrice / (quantity * peoplePerClass) / singlePrice) * 100);
  return percent > 0 ? percent : null;
}

/** Pesos saved per class-seat versus the single price; null exactly when `savingsPercent` is. */
export function savingsPerClass(
  singlePrice: number | null,
  totalPrice: number,
  quantity: number,
  peoplePerClass = 1,
): number | null {
  if (singlePrice === null) return null;
  if (savingsPercent(singlePrice, totalPrice, quantity, peoplePerClass) === null) return null;
  return singlePrice - pricePerClass(totalPrice, quantity, peoplePerClass);
}

function classCount(count: number, word: Word): string {
  return `${count} ${wordFor(word, count)}`;
}

/** "4 clases", or "4 clases × 2 personas = 8 clases" in a couple/group pack. */
export function classesLabel(quantity: number, peoplePerClass: number, word: Word): string {
  if (peoplePerClass <= 1) return classCount(quantity, word);
  return `${classCount(quantity, word)} × ${peoplePerClass} personas = ${classCount(quantity * peoplePerClass, word)}`;
}

/** "$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)" (the saving only when there is one). */
export function packSummary(
  singlePrice: number | null,
  totalPrice: number,
  quantity: number,
  peoplePerClass: number,
  word: Word,
): string {
  const price = formatArs(pricePerClass(totalPrice, quantity, peoplePerClass));
  const perClass = `${price} ${perClassLabel(peoplePerClass, word)}`;
  const saved = savingsPercent(singlePrice, totalPrice, quantity, peoplePerClass);
  const savedArs = savingsPerClass(singlePrice, totalPrice, quantity, peoplePerClass);
  if (saved === null || savedArs === null) return perClass;
  return `${perClass} · ahorrás ${saved} % (${formatArs(savedArs)} menos por ${word.singular})`;
}

/** The lowest price per class across the shop's ordinary options, and the pack it comes from. */
export type UnitPriceHint = { perUnitArs: number; packQuantity: number | null };

type UnitPriceOption = {
  kind: 'single' | 'pack';
  quantity: number;
  priceArs: number;
  isSpecial?: boolean;
  peoplePerClass?: number;
};

/**
 * "From" price of a shop: price ÷ classes of its cheapest ordinary option. Special packs (with
 * conditions) and couple/group packs are left out so the headline doesn't promise what most
 * people can't get. On a tie the single class wins, so no pack is named for the same price.
 */
export function cheapestUnitPrice(options: UnitPriceOption[]): UnitPriceHint | null {
  const usable = options.filter(
    (o) => o.quantity > 0 && o.priceArs > 0 && !o.isSpecial && (o.peoplePerClass ?? 1) <= 1,
  );
  let best: UnitPriceOption | null = null;
  for (const option of usable) {
    if (best === null) {
      best = option;
      continue;
    }
    const ratio = option.priceArs / option.quantity;
    const bestRatio = best.priceArs / best.quantity;
    if (ratio < bestRatio || (ratio === bestRatio && option.kind === 'single')) best = option;
  }
  if (best === null) return null;
  return {
    perUnitArs: Math.round(best.priceArs / best.quantity),
    packQuantity: best.kind === 'single' ? null : best.quantity,
  };
}

/** "Desde $ 6.250 por clase (pack de 8)"; no parentheses when the single class is the cheapest. */
export function fromPriceText(hint: UnitPriceHint, word: Word): string {
  const pack = hint.packQuantity === null ? '' : ` (pack de ${hint.packQuantity})`;
  return `Desde ${formatArs(hint.perUnitArs)} por ${word.singular}${pack}`;
}

/** Digits only → integer, or null when empty / not a whole number. */
export function parseWholeNumber(text: string): number | null {
  const digits = text.replace(/[.\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

export type PackDraft = {
  name: string;
  conditions: string;
  quantity: string;
  price: string;
  validityDays: string;
  peoplePerClass: string;
};
export type PackErrors = Partial<Record<keyof PackDraft, string>>;

export function validatePrice(text: string): string | undefined {
  const value = parseWholeNumber(text);
  if (value === null || value <= 0) return 'Poné un precio mayor a $ 0.';
  if (value > MAX_PRICE_ARS) return 'Ese precio es demasiado alto.';
  return undefined;
}

/** Form checks for a pack. An empty name falls back to "Pack de n"; two packs may share a size. */
export function validatePack(draft: PackDraft, word: Word): PackErrors {
  const errors: PackErrors = {};
  const quantity = parseWholeNumber(draft.quantity);
  if (quantity === null || quantity < PACK_MIN_QUANTITY || quantity > PACK_MAX_QUANTITY) {
    errors.quantity = `Un pack tiene entre ${PACK_MIN_QUANTITY} y ${PACK_MAX_QUANTITY} ${word.plural}.`;
  }
  if (draft.name.trim().length > MAX_NAME_LENGTH) {
    errors.name = `El nombre tiene hasta ${MAX_NAME_LENGTH} caracteres.`;
  }
  if (draft.conditions.trim().length > MAX_CONDITIONS_LENGTH) {
    errors.conditions = `Las condiciones tienen hasta ${MAX_CONDITIONS_LENGTH} caracteres.`;
  }
  const people = parseWholeNumber(draft.peoplePerClass);
  if (people === null || people < 1 || people > MAX_PEOPLE_PER_CLASS) {
    errors.peoplePerClass = phrase(
      `Las personas por {word} van de 1 a ${MAX_PEOPLE_PER_CLASS}.`,
      word,
    );
  }
  const price = validatePrice(draft.price);
  if (price) errors.price = price;
  const days = parseWholeNumber(draft.validityDays);
  if (days === null || days < 1 || days > MAX_VALIDITY_DAYS) {
    errors.validityDays = `El vencimiento va de 1 a ${MAX_VALIDITY_DAYS} días.`;
  }
  return errors;
}

/** New order after moving the item at `index` one step (−1 up, +1 down); same list at the edges. */
export function moveItem<T>(items: T[], index: number, step: -1 | 1): T[] {
  const target = index + step;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  next.splice(target, 0, ...next.splice(index, 1));
  return next;
}
