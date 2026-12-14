import type { Config } from 'tailwindcss';

import { colorVar } from './src/design/colorVars';
import { colors, fonts, radii, sizes, spacing, typeScale } from './src/design/tokens';

/** Tailwind wants CSS lengths; tokens are plain numbers (px). */
function toPx(scale: Record<string, number>): Record<string, string> {
  return Object.fromEntries(Object.entries(scale).map(([key, value]) => [key, `${value}px`]));
}

const colorVars = Object.fromEntries(Object.keys(colors).map((name) => [name, colorVar(name)]));

const fontSize = Object.fromEntries(
  Object.entries(typeScale).map(([name, [size, lineHeight]]) => [
    name,
    [`${size}px`, { lineHeight: `${lineHeight}px` }] as [string, { lineHeight: string }],
  ]),
);

const fontFamily = Object.fromEntries(
  Object.entries(fonts).map(([name, family]) => [name, [family]]),
);

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  // app.json fija userInterfaceStyle: 'light' y Expo setea el esquema a mano en web;
  // con darkMode 'media' NativeWind lo rechaza.
  darkMode: 'class',
  // The preset ships as CommonJS without a typed module entry.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  presets: [require('nativewind/preset')],
  theme: {
    // Values are CSS variables that ThemeProvider sets for the active scheme.
    colors: { ...colorVars, transparent: 'transparent' },
    spacing: toPx(spacing),
    borderRadius: { none: '0px', ...toPx(radii) },
    fontFamily,
    fontSize,
    minHeight: toPx(sizes),
    minWidth: toPx(sizes),
    maxWidth: toPx(sizes),
    width: { ...toPx(spacing), ...toPx(sizes), full: '100%' },
    height: { ...toPx(spacing), ...toPx(sizes), full: '100%' },
  },
};

export default config;
