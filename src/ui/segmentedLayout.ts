/** How a group of options is drawn: side by side, or one per line when they don't fit. */
export type SegmentedLayout = 'row' | 'list';

/**
 * Row only when we know both widths and the options fit. Until the first measure we draw the row
 * (the common case) so desktop never flashes a list.
 */
export function pickSegmentedLayout(
  availableWidth: number | null,
  rowWidth: number | null,
): SegmentedLayout {
  if (availableWidth === null || rowWidth === null) return 'row';
  return rowWidth <= availableWidth ? 'row' : 'list';
}
