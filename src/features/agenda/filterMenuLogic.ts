export type Anchor = { x: number; y: number; width: number; height: number };

const MARGIN = 8;
const GAP = 4;
const MIN_WIDTH = 176;

/** Where the floating options go: under the button, kept inside the window (phones at 360 px). */
export function menuPosition(anchor: Anchor, window: { width: number; height: number }) {
  const minWidth = Math.min(MIN_WIDTH, window.width - MARGIN * 2);
  const left = Math.max(MARGIN, Math.min(anchor.x, window.width - minWidth - MARGIN));
  return {
    top: Math.min(anchor.y + anchor.height + GAP, window.height - MARGIN * 2),
    left,
    minWidth,
    maxWidth: window.width - left - MARGIN,
  };
}
