import { sizes } from '@/design/tokens';

/**
 * Height for a multiline field on web, where the textarea keeps a fixed height and would scroll
 * instead of growing. `contentHeight` is the textarea's scrollHeight (padding included); the 4 px
 * are the border, which scrollHeight leaves out but the field's height counts.
 */
export function multilineFieldHeight(contentHeight: number): number {
  return Math.max(sizes.fieldMultiline, Math.ceil(contentHeight) + 4);
}

/**
 * Next web height after a content-size report. It only grows, and ignores 1-px differences:
 * a fixed-height textarea never reports less than its own height, and with fractional zoom the
 * rounding made each new height report a slightly different one, so the field resized forever
 * and froze the page.
 */
export function nextMultilineFieldHeight(
  current: number | undefined,
  contentHeight: number,
): number {
  const next = multilineFieldHeight(contentHeight);
  if (current === undefined) return next;
  return next > current + 1 ? next : current;
}
