import { SUPABASE_URL } from './support/env';

/**
 * Fails fast, with the fix, when the local stack runs without the Edge Functions runtime: the
 * account-deletion specs call `delete-account` for real and otherwise fail deep inside with a
 * generic timeout (dQ9oUmJa: `supabase start -x ...` had left the runtime stopped).
 */
export default async function globalSetup(): Promise<void> {
  const url = `${SUPABASE_URL}/functions/v1/delete-account`;
  const reachable = await fetch(url, { method: 'OPTIONS' }).then(
    (response) => response.status < 500,
    () => false,
  );
  if (!reachable) {
    throw new Error(
      `Las Edge Functions no responden en ${url}. Corré \`supabase stop\` y \`supabase start\` ` +
        '(sin `-x edge-runtime`) antes del e2e.',
    );
  }
}
