import { createSupabaseClient } from './client';

describe('getSupabase', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('falla si el entorno no está configurado', () => {
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- módulo fresco por test (singleton)
    const { getSupabase } = require('./client') as typeof import('./client');
    expect(() => getSupabase()).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('devuelve siempre la misma instancia', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'k';
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- módulo fresco por test (singleton)
    const { getSupabase } = require('./client') as typeof import('./client');
    expect(getSupabase()).toBe(getSupabase());
  });
});

describe('createSupabaseClient', () => {
  it('falla si falta la URL o la clave', () => {
    expect(() => createSupabaseClient({ url: undefined, publishableKey: 'k' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
    expect(() => createSupabaseClient({ url: 'http://x', publishableKey: '' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/,
    );
  });

  it('crea el cliente con configuración válida', () => {
    const client = createSupabaseClient({ url: 'http://127.0.0.1:54321', publishableKey: 'k' });
    expect(typeof client.from).toBe('function');
  });
});
