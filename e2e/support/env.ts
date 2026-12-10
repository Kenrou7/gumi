/**
 * Local Supabase endpoints. The defaults are the fixed development values every
 * `supabase start` prints (they protect nothing); CI overrides them from `supabase status`.
 */
export const SUPABASE_URL = process.env.E2E_SUPABASE_URL ?? 'http://127.0.0.1:54321';

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.E2E_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

export const SUPABASE_SECRET_KEY =
  process.env.E2E_SUPABASE_SECRET_KEY ?? 'sb_secret_N7UND0UgjKTVK-Uodkm0Hg_xSvEMPvz';

/** supabase-js keeps the session in localStorage under `sb-<first host label>-auth-token`. */
export const SESSION_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;
