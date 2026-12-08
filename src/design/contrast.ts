/** WCAG 2.x contrast helpers, used to keep the palette AA-compliant. */

const HEX_COLOR = /^#([0-9a-f]{6})$/i;

function channelToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const match = HEX_COLOR.exec(hex);
  if (!match?.[1]) {
    throw new Error(`Expected a #RRGGBB color, got "${hex}"`);
  }
  const value = parseInt(match[1], 16);
  const r = channelToLinear((value >> 16) & 0xff);
  const g = channelToLinear((value >> 8) & 0xff);
  const b = channelToLinear(value & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const [lighter, darker] = a > b ? [a, b] : [b, a];
  return (lighter + 0.05) / (darker + 0.05);
}

/** AA thresholds: 4.5 for normal text, 3 for large text and UI component boundaries. */
export const AA = { text: 4.5, large: 3, ui: 3 } as const;
