import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

type SupabaseEnv = { url: string | undefined; publishableKey: string | undefined };

/** Falla al arrancar (no a mitad de uso) si falta la configuración. */
export function createSupabaseClient({ url, publishableKey }: SupabaseEnv): TypedSupabaseClient {
  if (!url || !publishableKey) {
    throw new Error(
      'Falta EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).',
    );
  }
  return createClient<Database>(url, publishableKey);
}

let instance: TypedSupabaseClient | undefined;

/** Cliente único de la app. Solo usa la clave pública: nunca la service role. */
export function getSupabase(): TypedSupabaseClient {
  instance ??= createSupabaseClient({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  return instance;
}
