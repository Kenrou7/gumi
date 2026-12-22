import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  APPEARANCE_KEY,
  loadAppearance,
  parseAppearance,
  PRERENDERED_SCHEME,
  resolveScheme,
  saveAppearance,
  schemeForRender,
} from './appearance';
import { paletteVars } from './colorVars';
import { colors, darkColors } from './tokens';

describe('parseAppearance', () => {
  it.each(['light', 'dark', 'system'] as const)('accepts %s', (value) => {
    expect(parseAppearance(value)).toBe(value);
  });

  it.each([null, '', 'auto', 'DARK'])('rejects %p', (value) => {
    expect(parseAppearance(value)).toBeNull();
  });
});

describe('resolveScheme', () => {
  it('follows the system when asked to', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
  });

  it('counts a device that reports nothing as light', () => {
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('system', undefined)).toBe('light');
  });

  it('ignores the system once a choice is made', () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });
});

describe('schemeForRender', () => {
  it('matches the prerendered light HTML before hydrating, even on a dark device', () => {
    expect(schemeForRender('system', 'dark', false)).toBe(PRERENDERED_SCHEME);
    expect(schemeForRender('dark', 'dark', false)).toBe('light');
  });

  it('uses the real scheme once hydrated', () => {
    expect(schemeForRender('system', 'dark', true)).toBe('dark');
    expect(schemeForRender('dark', 'light', true)).toBe('dark');
    expect(schemeForRender('light', 'dark', true)).toBe('light');
  });
});

describe('stored appearance', () => {
  beforeEach(() => AsyncStorage.clear());

  it('defaults to the system when nothing is stored', async () => {
    expect(await loadAppearance()).toBe('system');
  });

  it('remembers the choice on this device', async () => {
    await saveAppearance('dark');
    expect(await AsyncStorage.getItem(APPEARANCE_KEY)).toBe('dark');
    expect(await loadAppearance()).toBe('dark');
  });

  it('falls back to the system on a corrupt value', async () => {
    await AsyncStorage.setItem(APPEARANCE_KEY, 'purple');
    expect(await loadAppearance()).toBe('system');
  });
});

describe('palettes', () => {
  it('define the same tokens in both schemes', () => {
    expect(Object.keys(darkColors).sort()).toEqual(Object.keys(colors).sort());
  });

  it('expose one CSS variable per token with the scheme value', () => {
    expect(paletteVars('dark')['--color-canvas']).toBe(darkColors.canvas);
    expect(paletteVars('light')['--color-canvas']).toBe(colors.canvas);
  });
});
