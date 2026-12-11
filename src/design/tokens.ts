/**
 * Single source of truth for Gumi's visual language.
 * Tailwind (NativeWind) reads these through `tailwind.config.ts`; code that needs raw
 * values (navigation theme, placeholders, icons) imports them directly.
 */

/** Gummy-bear flavors on a lavender-milk canvas. Text pairs are checked for AA in tests. */
export const colors = {
  canvas: '#F5F1FF',
  surface: '#FFFFFF',
  sunken: '#EDE7FF',
  ink: '#241A4D',
  inkSoft: '#574B80',
  outline: '#8D82B8',
  hairline: '#E2DAFA',
  raspberry: '#C2185B',
  raspberryPressed: '#A0134A',
  raspberrySoft: '#FFE1EC',
  mint: '#0B6E5A',
  mintSoft: '#D3F4EA',
  lemon: '#7A4F00',
  lemonSoft: '#FFF0BF',
  orange: '#A13F00',
  orangeSoft: '#FFE4CF',
  danger: '#B3261E',
  dangerSoft: '#FDE3E1',
  neutralSoft: '#ECE8F5',
  white: '#FFFFFF',
} as const;

export type ColorToken = keyof typeof colors;

/** Font family names as registered by `useFonts` (same key on web and native). */
export const fonts = {
  display: 'Baloo2_800ExtraBold',
  heading: 'Baloo2_700Bold',
  body: 'Figtree_400Regular',
  bodyStrong: 'Figtree_600SemiBold',
  bodyBold: 'Figtree_700Bold',
} as const;

/** Modular type scale (~1.25), in px: [fontSize, lineHeight]. */
export const typeScale = {
  caption: [13, 18],
  small: [15, 22],
  body: [17, 25],
  lead: [21, 29],
  title: [26, 32],
  headline: [33, 38],
  display: [44, 46],
  wordmark: [88, 100],
} as const;

/** 4-px based spacing scale. */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28, // checkbox
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/** Fixed widths/heights that are not spacing: touch targets, text measures, small widgets. */
export const sizes = {
  touch: 44,
  field: 48,
  chip: 52,
  swatch: 104,
  navLabel: 160,
  measureNarrow: 320,
  measure: 360,
} as const;

/** Home logo: the blob's box is 230 * 0.72 = 166 tall; the taller area keeps text off it. */
export const homeLogo = { blob: 230, area: 200 } as const;

/** Radii grow with the size of the element: small parts are crisp, big ones are squishy. */
export const radii = {
  input: 14,
  button: 18,
  card: 26,
  check: 8,
  pill: 999,
} as const;

export const layout = {
  /** WCAG / platform minimum touch target. */
  minTouch: 44,
  /** Comfortable reading width for content on desktop. */
  maxContentWidth: 720,
  /** From this window width on, navigation moves to a side rail. */
  wideBreakpoint: 768,
} as const;
