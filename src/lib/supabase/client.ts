import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type { Database } from './database.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

type SupabaseEnv = { url: string | undefined; publishableKey: string | undefined };

const isWeb = Platform.OS === 'web';

/** Falla al arrancar (no a mitad de uso) si falta la configuración. */
export function createSupabaseClient({ url, publishableKey }: SupabaseEnv): TypedSupabaseClient {
  if (!url || !publishableKey) {
    throw new Error(
      'Falta EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).',
    );
  }
  return createClient<Database>(url, publishableKey, {
    auth: {
      // La sesión persiste en localStorage (web, por defecto) o AsyncStorage (nativo).
      storage: isWeb ? undefined : AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      // Solo la web vuelve de Google con la sesión en la URL.
      detectSessionInUrl: isWeb,
    },
  });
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
