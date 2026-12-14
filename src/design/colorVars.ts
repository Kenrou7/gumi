import { palettes, type ColorScheme } from './tokens';

/** CSS variable that carries a color token. */
export function colorVarName(token: string): string {
  return `--color-${token}`;
}

export function colorVar(token: string): string {
  return `var(${colorVarName(token)})`;
}

/** The variables a root view sets so Tailwind classes resolve to the given scheme. */
export function paletteVars(scheme: ColorScheme): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palettes[scheme]).map(([token, value]) => [colorVarName(token), value]),
  );
}
