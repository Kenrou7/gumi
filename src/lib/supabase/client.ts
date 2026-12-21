import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type { Database } from './database.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

type SupabaseEnv = { url: string | undefined; publishableKey: string | undefined };

const isWeb = Platform.OS === 'web';

function appEnv(): SupabaseEnv {
  return {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

/** Falla al arrancar (no a mitad de uso) si falta la configuración. */
function requireEnv({ url, publishableKey }: SupabaseEnv): { url: string; publishableKey: string } {
  if (!url || !publishableKey) {
    throw new Error(
      'Falta EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (ver .env.example).',
    );
  }
  return { url, publishableKey };
}

export function createSupabaseClient(env: SupabaseEnv): TypedSupabaseClient {
  const { url, publishableKey } = requireEnv(env);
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

/**
 * Un cliente aparte con la sesión solo en memoria (Botón de baja): ingresar con él no cambia quién
 * está en la app, así que la navegación no se mueve de la página. Se descarta al terminar.
 */
export function createDetachedClient(env: SupabaseEnv = appEnv()): TypedSupabaseClient {
  const { url, publishableKey } = requireEnv(env);
  return createClient<Database>(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'gumi-detached',
    },
  });
}

let instance: TypedSupabaseClient | undefined;

/** Cliente único de la app. Solo usa la clave pública: nunca la service role. */
export function getSupabase(): TypedSupabaseClient {
  instance ??= createSupabaseClient(appEnv());
  return instance;
}
