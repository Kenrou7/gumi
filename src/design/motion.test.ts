import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadMotion, MOTION_KEY, parseMotion, resolveReducedMotion, saveMotion } from './motion';

describe('parseMotion', () => {
  it.each(['system', 'reduce', 'full'] as const)('accepts %s', (value) => {
    expect(parseMotion(value)).toBe(value);
  });

  it.each([null, '', 'none', 'REDUCE'])('rejects %p', (value) => {
    expect(parseMotion(value)).toBeNull();
  });
});

describe('resolveReducedMotion', () => {
  it('follows the system when asked to', () => {
    expect(resolveReducedMotion('system', true)).toBe(true);
    expect(resolveReducedMotion('system', false)).toBe(false);
  });

  it('counts a device that reports nothing as full motion', () => {
    expect(resolveReducedMotion('system', null)).toBe(false);
    expect(resolveReducedMotion('system', undefined)).toBe(false);
  });

  it('lets the person force it either way, whatever the system says', () => {
    expect(resolveReducedMotion('reduce', false)).toBe(true);
    expect(resolveReducedMotion('full', true)).toBe(false);
  });
});

describe('load/save', () => {
  beforeEach(() => AsyncStorage.clear());

  it('defaults to the system preference', async () => {
    expect(await loadMotion()).toBe('system');
  });

  it('ignores a corrupt stored value', async () => {
    await AsyncStorage.setItem(MOTION_KEY, 'basura');
    expect(await loadMotion()).toBe('system');
  });

  it('remembers what was saved', async () => {
    await saveMotion('reduce');
    expect(await loadMotion()).toBe('reduce');
  });
});
