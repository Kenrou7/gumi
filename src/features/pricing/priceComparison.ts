import { phrase, type Word } from '@/features/vocabulary/vocabulary';

import type { PriceOption } from './pricingApi';
import { classesLabel, packSummary, pricePerClass, savingsPercent } from './pricingLogic';

/** One row of the "Ver precios" comparison: the single class or a pack. */
export type ComparisonRow = {
  id: string;
  title: string;
  totalArs: number;
  perClassArs: number;
  /** Whole % saved per class versus the single class; null when none or no single price. */
  savingsPercent: number | null;
  /** Days it stays valid; null for the single class (it never expires). */
  validityDays: number | null;
  /** Classes included (1 for the single class). */
  quantity: number;
  peoplePerClass: number;
  /** "4 clases" or "4 clases × 2 personas = 8 clases". */
  classesText: string;
  /** "$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)". */
  valueText: string;
  conditions: string | null;
};

export type PriceComparison = { regular: ComparisonRow[]; specials: ComparisonRow[] };

/** The shop's prices as comparison rows: single class first, then common packs; special packs apart. */
export function buildPriceComparison(prices: PriceOption[], word: Word): PriceComparison {
  const single = prices.find((p) => p.kind === 'single') ?? null;
  const singlePrice = single?.priceArs ?? null;
  const toRow = (p: PriceOption): ComparisonRow => ({
    id: p.id,
    title: p.kind === 'single' ? phrase('{Word} {suelta/suelto}', word) : p.name,
    totalArs: p.priceArs,
    perClassArs: pricePerClass(p.priceArs, p.quantity, p.peoplePerClass),
    savingsPercent:
      p.kind === 'single'
        ? null
        : savingsPercent(singlePrice, p.priceArs, p.quantity, p.peoplePerClass),
    validityDays: p.kind === 'single' ? null : p.validityDays,
    quantity: p.quantity,
    peoplePerClass: p.peoplePerClass,
    classesText: classesLabel(p.quantity, p.peoplePerClass, word),
    valueText: packSummary(
      p.kind === 'single' ? null : singlePrice,
      p.priceArs,
      p.quantity,
      p.peoplePerClass,
      word,
    ),
    conditions: p.conditions,
  });
  const packs = prices.filter((p) => p.kind === 'pack');
  return {
    regular: [...(single ? [single] : []), ...packs.filter((p) => !p.isSpecial)].map(toRow),
    specials: packs.filter((p) => p.isSpecial).map(toRow),
  };
}
