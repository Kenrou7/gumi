import { classesLabel, formatArs, packSummary, peopleLabel } from '@/features/pricing/pricingLogic';
import { formatSessionStart } from '@/features/schedule/scheduleLogic';
import { capitalize, phrase, wordFor, type Word } from '@/features/vocabulary/vocabulary';

/** Query param that opens a shop's page straight on "Comprar créditos" (from Mis comercios). */
export const BUY_PARAM = 'comprar';

/** A price the teacher offers: the single class (quantity 1) or a pack. */
export type PricedOption = {
  id: string;
  kind: 'single' | 'pack';
  quantity: number;
  priceArs: number;
  /** Shown for special packs. */
  name?: string;
  /** Special packs (with conditions) are chosen by hand and never enter the automatic total. */
  isSpecial?: boolean;
  conditions?: string | null;
  /** More than 1 for a couple/group pack. */
  peoplePerClass?: number;
};

/** "2 personas por clase · Condiciones: Solo de noche" for a special pack's detail line. */
export function specialDetail(option: PricedOption, word: Word): string {
  const parts = [
    peopleLabel(option.peoplePerClass ?? 1, word),
    option.conditions ? `Condiciones: ${option.conditions}` : null,
  ];
  return parts.filter((part) => part !== null).join(' · ');
}

/** `count` units of one option inside a purchase. */
export type PlanLine = {
  optionId: string;
  kind: 'single' | 'pack';
  quantity: number;
  count: number;
  /** Only for special packs: their own name instead of "pack de n". */
  name?: string;
};

export type PurchasePlan = {
  lines: PlanLine[];
  /** Pesos to pay. */
  total: number;
  /** Credits the student ends up with (can be more than the classes still to pay). */
  credits: number;
};

export type PlanUpgrade = { plan: PurchasePlan; extraArs: number };

export type Checkout = {
  /** Existing credits spent first, one per class. */
  creditsUsed: number;
  /** Classes that still need a purchase. */
  toBuy: number;
  /** Cheapest way to cover `toBuy`; null when there is nothing to buy or no prices to buy with. */
  recommended: PurchasePlan | null;
  /** A bigger pack for a little more, to offer next to the recommended plan. */
  upgrade: PlanUpgrade | null;
  /** Special packs the student can pick by hand, each already sized to cover `toBuy`. */
  specials: SpecialChoice[];
};

export type SpecialChoice = { option: PricedOption; plan: PurchasePlan };

const NO_PLAN: PurchasePlan = { lines: [], total: 0, credits: 0 };

type Cell = { cost: number; items: number; option: number };

function cellAt(table: Cell[], index: number): Cell {
  const cell = table[index];
  if (!cell) throw new Error(`price table has no entry ${index}`);
  return cell;
}

/** Cheapest plan with at least `needed` credits: fewest pesos, then fewest leftover credits, then fewest items. */
function cheapestPlan(options: PricedOption[], needed: number): PurchasePlan | null {
  if (needed <= 0) return NO_PLAN;
  const usable = options.filter((o) => o.quantity > 0 && o.priceArs > 0);
  if (usable.length === 0) return null;
  // Buying more than needed can be cheaper (a 4-pack under three singles): look up to one pack past it.
  const limit = needed + Math.max(...usable.map((o) => o.quantity));
  // table[n] = cheapest way to get exactly n credits; `option` is the last one added.
  const table: Cell[] = Array.from({ length: limit + 1 }, () => ({
    cost: Infinity,
    items: Infinity,
    option: -1,
  }));
  table[0] = { cost: 0, items: 0, option: -1 };
  for (let credits = 1; credits <= limit; credits += 1) {
    const here = cellAt(table, credits);
    usable.forEach((option, index) => {
      if (credits < option.quantity) return;
      const before = cellAt(table, credits - option.quantity);
      if (before.cost === Infinity) return;
      const cost = before.cost + option.priceArs;
      const items = before.items + 1;
      if (cost < here.cost || (cost === here.cost && items < here.items)) {
        here.cost = cost;
        here.items = items;
        here.option = index;
      }
    });
  }
  let best = -1;
  for (let credits = needed; credits <= limit; credits += 1) {
    const cell = cellAt(table, credits);
    if (cell.cost === Infinity) continue;
    if (best === -1 || cell.cost < cellAt(table, best).cost) best = credits;
  }
  if (best === -1) return null;

  const counts = new Map<PricedOption, number>();
  for (let at = best; at > 0;) {
    const option = usable[cellAt(table, at).option];
    if (!option) throw new Error('price table is inconsistent');
    counts.set(option, (counts.get(option) ?? 0) + 1);
    at -= option.quantity;
  }
  const lines: PlanLine[] = [...counts.entries()]
    .map(([option, count]) => ({
      optionId: option.id,
      kind: option.kind,
      quantity: option.quantity,
      count,
    }))
    // Biggest packs first, the single class last: "pack de 2 + 1 clase".
    .sort((a, b) => b.quantity - a.quantity);
  return { lines, total: cellAt(table, best).cost, credits: best };
}

/** A single pack bigger than what the cheapest plan gives, for the smallest extra price. */
function bestUpgrade(options: PricedOption[], recommended: PurchasePlan): PlanUpgrade | null {
  const candidates = options
    .filter((o) => o.kind === 'pack' && o.quantity > recommended.credits)
    .map((o) => ({ option: o, extraArs: o.priceArs - recommended.total }))
    .filter((c) => c.extraArs >= 0)
    .sort((a, b) => a.extraArs - b.extraArs || a.option.quantity - b.option.quantity);
  const pick = candidates[0];
  if (!pick) return null;
  const { option } = pick;
  return {
    extraArs: pick.extraArs,
    plan: {
      lines: [{ optionId: option.id, kind: option.kind, quantity: option.quantity, count: 1 }],
      total: option.priceArs,
      credits: option.quantity,
    },
  };
}

/** Enough units of one special pack to cover `needed` classes. */
function specialPlan(option: PricedOption, needed: number): PurchasePlan {
  const count = Math.ceil(needed / option.quantity);
  return {
    lines: [
      {
        optionId: option.id,
        kind: option.kind,
        quantity: option.quantity,
        count,
        name: option.name,
      },
    ],
    total: option.priceArs * count,
    credits: option.quantity * count,
  };
}

/** What the student has to pay for `classCount` classes, spending the credits they already have first. */
export function computeCheckout(input: {
  classCount: number;
  credits: number;
  options: PricedOption[];
}): Checkout {
  const classCount = Math.max(0, Math.floor(input.classCount));
  const creditsUsed = Math.min(classCount, Math.max(0, Math.floor(input.credits)));
  const toBuy = classCount - creditsUsed;
  if (toBuy === 0) return { creditsUsed, toBuy, recommended: null, upgrade: null, specials: [] };
  // Only common packs take part in the automatic total.
  const common = input.options.filter((o) => !o.isSpecial);
  const recommended = cheapestPlan(common, toBuy);
  const upgrade = recommended ? bestUpgrade(common, recommended) : null;
  const specials = input.options
    .filter((o) => o.isSpecial && o.quantity > 0 && o.priceArs > 0)
    .map((option) => ({ option, plan: specialPlan(option, toBuy) }));
  return { creditsUsed, toBuy, recommended, upgrade, specials };
}

/** "pack de 2 + 1 clase", "2 packs de 4", "3 clases". */
export function describePlanLines(
  lines: Pick<PlanLine, 'kind' | 'quantity' | 'count' | 'name'>[],
  word: Word,
): string {
  return lines
    .map((line) => {
      if (line.name) return line.count === 1 ? line.name : `${line.count} × ${line.name}`;
      if (line.kind === 'single') return `${line.count} ${wordFor(word, line.count)}`;
      return line.count === 1
        ? `pack de ${line.quantity}`
        : `${line.count} packs de ${line.quantity}`;
    })
    .join(' + ');
}

/** What one unit of an option is called: "1 clase", "pack de 4" or a special pack's own name. */
export function describeOption(option: PricedOption, word: Word): string {
  return describePlanLines(
    [
      {
        kind: option.kind,
        quantity: option.quantity,
        count: 1,
        name: option.isSpecial ? option.name : undefined,
      },
    ],
    word,
  );
}

/** What one buyable option shows: total and classes included, then per-class price and saving. */
export type ChoiceText = { detail: string; notes: string[] };

/** Lines for an option in "Comprar créditos"; the saving compares against the single class, if any. */
export function purchaseChoiceText(
  option: PricedOption,
  options: PricedOption[],
  word: Word,
): ChoiceText {
  const total = formatArs(option.priceArs);
  if (option.kind === 'single') {
    return { detail: `${total} · ${phrase('{una/un} {sola/solo} {word}', word)}`, notes: [] };
  }
  const people = option.peoplePerClass ?? 1;
  const singlePrice = options.find((o) => o.kind === 'single')?.priceArs ?? null;
  const notes = [packSummary(singlePrice, option.priceArs, option.quantity, people, word)];
  if (option.conditions) notes.push(`Condiciones: ${option.conditions}`);
  return { detail: `${total} · ${classesLabel(option.quantity, people, word)}`, notes };
}

/** The options a student can buy on their own (no classes picked): common first, specials after. */
export function purchasableOptions(options: PricedOption[]): {
  common: PricedOption[];
  specials: PricedOption[];
} {
  const usable = options.filter((o) => o.quantity > 0 && o.priceArs > 0);
  return {
    common: usable.filter((o) => !o.isSpecial),
    specials: usable.filter((o) => o.isSpecial),
  };
}

export function upgradeLabel(upgrade: PlanUpgrade, word: Word): string {
  const quantity = upgrade.plan.credits;
  return upgrade.extraArs === 0
    ? `Llevás ${quantity} ${word.plural} al mismo precio`
    : `Por ${formatArs(upgrade.extraArs)} más llevás ${quantity} ${word.plural}`;
}

export type ClassRef = { title: string; startsAt: string };

/** The WhatsApp message that tells the shop about the transfer; the student attaches the receipt. */
export function buildPaymentNotice(input: {
  studentName: string;
  total: number;
  lines: Pick<PlanLine, 'kind' | 'quantity' | 'count' | 'name'>[];
  classes: ClassRef[];
  word: Word;
}): string {
  const intro = `Hola, soy ${input.studentName}. Te transferí ${formatArs(input.total)} por ${describePlanLines(input.lines, input.word)}. Te paso el comprobante.`;
  // A purchase without bookings has no classes to list.
  if (input.classes.length === 0) return intro;
  const classes = input.classes
    .map((c) => `• ${c.title}, ${formatSessionStart(c.startsAt)}`)
    .join('\n');
  return [intro, `${capitalize(input.word.plural)} que reservé:`, classes].join('\n');
}

/** Headline of the compact pending-payment notice: a class booking or a credit purchase. */
export function pendingPaymentTitle(request: {
  classes: unknown[];
  totalArs: number;
  lines: Pick<PlanLine, 'kind' | 'quantity' | 'count' | 'name'>[];
  word: Word;
}): string {
  const total = formatArs(request.totalArs);
  return request.classes.length === 0
    ? `Compra pendiente: ${total} · ${describePlanLines(request.lines, request.word)}`
    : `Pago pendiente: ${total}`;
}

/** The one line under the headline: what happens once the teacher confirms. */
export function pendingPaymentHint(request: { classes: unknown[] }): string {
  return request.classes.length === 0
    ? 'Los créditos se suman cuando el comercio confirme.'
    : 'Tu lugar está guardado hasta que el comercio confirme.';
}

/** Opens a chat with `phone` ("549" + 10 digits) with the message already written. */
export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
