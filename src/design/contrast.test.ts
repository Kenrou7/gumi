import { STATUS_APPEARANCE, statusColors, type BookingStatus } from '@/ui/status';

import { AA, contrastRatio, relativeLuminance } from './contrast';
import { palettes, type ColorScheme, type Palette } from './tokens';

describe('contrastRatio', () => {
  it('is 21 for black on white and symmetric', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });

  it('is 1 for identical colors', () => {
    expect(contrastRatio('#C2185B', '#C2185B')).toBe(1);
  });

  it('rejects malformed colors', () => {
    expect(() => relativeLuminance('red')).toThrow('#RRGGBB');
    expect(() => relativeLuminance('#FFF')).toThrow('#RRGGBB');
  });
});

const SCHEMES = Object.entries(palettes) as [ColorScheme, Palette][];

describe.each(SCHEMES)('%s palette accessibility (AA)', (_scheme, colors) => {
  const textPairs: [string, keyof Palette, keyof Palette][] = [
    ['body text on canvas', 'ink', 'canvas'],
    ['secondary text on canvas', 'inkSoft', 'canvas'],
    ['secondary text on cards', 'inkSoft', 'surface'],
    ['secondary text on inputs', 'inkSoft', 'sunken'],
    ['primary button label', 'white', 'raspberry'],
    ['pressed primary button label', 'white', 'raspberryPressed'],
    ['secondary button label', 'raspberry', 'raspberrySoft'],
    ['link-style text on canvas', 'raspberry', 'canvas'],
    ['error message', 'danger', 'surface'],
    ['error toast', 'danger', 'dangerSoft'],
    ['success toast', 'mint', 'mintSoft'],
    ['class block text on the booked part', 'ink', 'fillBooked'],
    ['class block text on the free part', 'ink', 'mintSoft'],
    ['orange text on its soft background', 'orange', 'orangeSoft'],
  ];

  it.each(textPairs)('%s meets 4.5:1', (_name, fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(AA.text);
  });

  it.each(Object.keys(STATUS_APPEARANCE) as BookingStatus[])(
    'status chip "%s" meets 4.5:1',
    (status) => {
      const { text, background } = statusColors(status, colors);
      expect(contrastRatio(text, background)).toBeGreaterThanOrEqual(AA.text);
    },
  );

  // Every text-capable token on every background token: a palette tweak can never drop
  // below AA without this failing.
  const textTokens = ['ink', 'inkSoft', 'raspberry', 'mint', 'lemon', 'orange', 'danger'] as const;
  const backgroundTokens = [
    'canvas',
    'surface',
    'sunken',
    'raspberrySoft',
    'mintSoft',
    'lemonSoft',
    'orangeSoft',
    'dangerSoft',
    'neutralSoft',
  ] as const;
  const matrix = textTokens.flatMap((fg) => backgroundTokens.map((bg) => [fg, bg] as const));

  it.each(matrix)('%s text on %s meets 4.5:1', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(AA.text);
  });

  // Text legible on both parts leaves little luminosity gap between them, so the ink divider
  // is what tells booked from free without relying on hue.
  it.each(['fillBooked', 'mintSoft'] as const)(
    'the divider in a class block meets 3:1 on %s',
    (part) => {
      expect(contrastRatio(colors.ink, colors[part])).toBeGreaterThanOrEqual(AA.ui);
    },
  );

  it.each(['canvas', 'surface'] as const)('outline (borders, icons) on %s meets 3:1', (bg) => {
    expect(contrastRatio(colors.outline, colors[bg])).toBeGreaterThanOrEqual(AA.ui);
  });

  it.each(['light', 'dark'] as const)('off switch rail (outline) meets 3:1 in %s', (scheme) => {
    const palette = palettes[scheme];
    expect(contrastRatio(palette.outline, palette.surface)).toBeGreaterThanOrEqual(AA.ui);
    expect(contrastRatio(palette.outline, palette.canvas)).toBeGreaterThanOrEqual(AA.ui);
  });

  it.each(['canvas', 'surface'] as const)('raspberry (focus, selection) on %s meets 3:1', (bg) => {
    expect(contrastRatio(colors.raspberry, colors[bg])).toBeGreaterThanOrEqual(AA.ui);
  });

  it('danger zone border and warning icon on the card meet 3:1', () => {
    expect(contrastRatio(colors.danger, colors.surface)).toBeGreaterThanOrEqual(AA.ui);
  });

  it('input outline is visible against the surface (3:1)', () => {
    expect(contrastRatio(colors.outline, colors.surface)).toBeGreaterThanOrEqual(AA.ui);
  });
});
