import { sizes } from '@/design/tokens';

/**
 * Height for a multiline field on web, where the textarea keeps a fixed height and would scroll
 * instead of growing. `contentHeight` is the textarea's scrollHeight (padding included); the 4 px
 * are the border, which scrollHeight leaves out but the field's height counts.
 */
export function multilineFieldHeight(contentHeight: number): number {
  return Math.max(sizes.fieldMultiline, Math.ceil(contentHeight) + 4);
}
