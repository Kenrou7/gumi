import { createSupabaseClient } from './client';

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
