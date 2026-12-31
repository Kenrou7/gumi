import { savingsPercent } from '@/features/pricing/pricingLogic';

import type { PricedOption, PurchasePlan } from './checkoutLogic';

/** The ordinary pack that gives the lowest price per class, sized to cover what is still to pay. */
export type BestValue = {
  option: PricedOption;
  plan: PurchasePlan;
  /** Whole % saved per class versus the single class; null when there is no single price. */
  savingsPercent: number | null;
};

function perClass(option: PricedOption): number {
  return option.priceArs / (option.quantity * (option.peoplePerClass ?? 1));
}

/**
 * The pack worth pointing out in the booking summary: the ordinary (non-special) pack with the
 * lowest price per class, only when it beats the single class. It is offered, never chosen for
 * the student. Null when no pack is a better deal than buying one class at a time.
 */
export function bestValueChoice(toBuy: number, options: PricedOption[]): BestValue | null {
  if (toBuy <= 0) return null;
  const usable = options.filter((o) => !o.isSpecial && o.quantity > 0 && o.priceArs > 0);
  const single = usable.find((o) => o.kind === 'single') ?? null;
  const packs = usable.filter((o) => o.kind === 'pack' && (o.peoplePerClass ?? 1) <= 1);
  // Cheapest per class first; the bigger pack on a tie.
  packs.sort((a, b) => perClass(a) - perClass(b) || b.quantity - a.quantity);
  const option = packs[0];
  if (!option) return null;
  if (single && perClass(option) >= perClass(single)) return null;
  const count = Math.ceil(toBuy / option.quantity);
  return {
    option,
    plan: {
      lines: [{ optionId: option.id, kind: 'pack', quantity: option.quantity, count }],
      total: option.priceArs * count,
      credits: option.quantity * count,
    },
    savingsPercent: single
      ? savingsPercent(single.priceArs, option.priceArs, option.quantity, 1)
      : null,
  };
}

/** Same purchase: the same options in the same amounts. */
export function samePlan(a: PurchasePlan, b: PurchasePlan): boolean {
  const key = (plan: PurchasePlan) =>
    plan.lines
      .map((l) => `${l.optionId}x${l.count}`)
      .sort()
      .join('+');
  return key(a) === key(b);
}
