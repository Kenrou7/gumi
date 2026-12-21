/**
 * Argentine price text: "$ 1.234,5". The *canonical* form is what the field holds and reports
 * ("1234,5": digits, optionally one comma); the *display* form adds "$ " and the thousands dots.
 * Pure on purpose, so the typing rules are tested without a screen.
 */

export const DEFAULT_MAX_DECIMALS = 2;
const PREFIX = '$ ';

/** Keeps digits and the first comma; anything else (dots, "$", spaces, letters) is ignored. */
export function toCanonicalPrice(raw: string, maxDecimals = DEFAULT_MAX_DECIMALS): string {
  const commaAt = raw.indexOf(',');
  const intRaw = commaAt === -1 ? raw : raw.slice(0, commaAt);
  const decimals = commaAt === -1 ? '' : raw.slice(commaAt + 1).replace(/\D/g, '');
  const digits = intRaw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (commaAt === -1 || maxDecimals <= 0) return digits;
  return `${digits || '0'},${decimals.slice(0, maxDecimals)}`;
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatPrice(canonical: string): string {
  if (canonical === '') return '';
  const [whole = '', decimals] = canonical.split(',');
  return `${PREFIX}${groupThousands(whole)}${decimals === undefined ? '' : `,${decimals}`}`;
}

/** The number a canonical text stands for; null when empty or not a price. */
export function parsePrice(canonical: string): number | null {
  if (!/^\d+(,\d*)?$/.test(canonical)) return null;
  return Number(canonical.replace(',', '.'));
}

export type PriceEdit = { canonical: string; display: string; caret: number };

function commonSuffixLength(a: string, b: string): number {
  let length = 0;
  while (
    length < a.length &&
    length < b.length &&
    a[a.length - 1 - length] === b[b.length - 1 - length]
  ) {
    length += 1;
  }
  return length;
}

function commonPrefixLength(a: string, b: string): number {
  let length = 0;
  while (length < a.length && length < b.length && a[length] === b[length]) length += 1;
  return length;
}

const isSignificant = (char: string | undefined) => char !== undefined && /[\d,]/.test(char);

export type Selection = { start: number; end: number };

/** Where the caret sits in `rawNew` after the edit, when the caret before it is known. */
function caretFromSelection(prev: string, rawNew: string, selection: Selection): number | null {
  if (selection.start !== selection.end) return null;
  const at = selection.start;
  const grew = rawNew.length - prev.length;
  if (grew >= 0) {
    // Typing or pasting at the caret.
    const typed = rawNew.slice(at, at + grew);
    return rawNew === prev.slice(0, at) + typed + prev.slice(at) ? at + grew : null;
  }
  const removed = -grew;
  if (rawNew === prev.slice(0, at - removed) + prev.slice(at)) return at - removed; // Backspace
  if (rawNew === prev.slice(0, at) + prev.slice(at + removed)) return at; // Delete key
  return null;
}

/** Fallback without a known caret: the edit is whatever differs between the two texts. */
function caretFromDiff(prev: string, rawNew: string): number {
  // The prefix is claimed first so a typed digit equal to its neighbour is not mistaken for the
  // unchanged tail (typing a 0 after "100" is an edit at the end, not in the middle).
  const prefix = commonPrefixLength(prev, rawNew);
  const room = Math.min(prev.length, rawNew.length) - prefix;
  return rawNew.length - Math.min(commonSuffixLength(prev, rawNew), room);
}

/**
 * Applies what the user just typed (`rawNew`) over what was displayed (`prevDisplay`).
 * The caret is placed so the same digits stay to its right, so deleting in the middle does not
 * send it to the end. `selection` is the caret before the edit (needed to tell which of several
 * equal digits was deleted); without it the edit location is guessed from the text difference.
 */
export function applyPriceEdit(
  prevDisplay: string,
  rawNew: string,
  maxDecimals = DEFAULT_MAX_DECIMALS,
  selection?: Selection,
): PriceEdit {
  const canonical = toCanonicalPrice(rawNew, maxDecimals);
  const display = formatPrice(canonical);
  const rawCaret =
    (selection && caretFromSelection(prevDisplay, rawNew, selection)) ??
    caretFromDiff(prevDisplay, rawNew);
  const rightCount = [...rawNew.slice(rawCaret)].filter(isSignificant).length;

  let caret = display.length;
  let seen = 0;
  while (caret > PREFIX.length && seen < rightCount) {
    caret -= 1;
    if (isSignificant(display[caret])) seen += 1;
  }
  // Never rest right after a dot: backspace there would delete the dot again and get stuck.
  if (display[caret - 1] === '.') caret -= 1;
  return { canonical, display, caret: display === '' ? 0 : Math.max(caret, PREFIX.length) };
}
