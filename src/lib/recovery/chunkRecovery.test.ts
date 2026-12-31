import {
  isChunkLoadError,
  RELOAD_STAMP_KEY,
  RELOAD_WINDOW_MS,
  shouldReloadForChunkError,
} from './chunkRecovery';

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => void (data[key] = value),
  };
}

const chunkError = new Error('Loading chunk 12 failed.');
const now = 1_000_000;

describe('isChunkLoadError', () => {
  it.each([
    'Loading chunk 3 failed.',
    'Failed to fetch dynamically imported module: https://x/avisos-1.js',
    "Unexpected token '<'",
    'Importing a module script failed.',
    'Loading module /avisos failed',
  ])('recognises %s', (message) => {
    expect(isChunkLoadError(new Error(message))).toBe(true);
  });

  it('ignores ordinary errors', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
  });
});

describe('shouldReloadForChunkError', () => {
  const ctx = (over: Partial<Parameters<typeof shouldReloadForChunkError>[0]> = {}) => ({
    error: chunkError,
    online: true,
    store: memoryStore(),
    now,
    ...over,
  });

  it('reloads the first time', () => {
    expect(shouldReloadForChunkError(ctx())).toBe(true);
  });

  it('does not loop: a second failure right after a reload shows the error screen', () => {
    const store = memoryStore({ [RELOAD_STAMP_KEY]: String(now - 5_000) });
    expect(shouldReloadForChunkError(ctx({ store }))).toBe(false);
  });

  it('may reload again once the window has passed', () => {
    const store = memoryStore({ [RELOAD_STAMP_KEY]: String(now - RELOAD_WINDOW_MS - 1) });
    expect(shouldReloadForChunkError(ctx({ store }))).toBe(true);
  });

  it('does not reload while offline', () => {
    expect(shouldReloadForChunkError(ctx({ online: false }))).toBe(false);
  });

  it('does not reload for other errors', () => {
    expect(shouldReloadForChunkError(ctx({ error: new Error('boom') }))).toBe(false);
  });
});
