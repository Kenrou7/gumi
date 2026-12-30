import type { TypedSupabaseClient } from '@/lib/supabase/client';

export type PushKeys = { endpoint: string; p256dh: string; auth: string };

/** Registers this device for the signed-in account (a browser used by someone else moves over). */
export async function savePushSubscription(
  client: TypedSupabaseClient,
  keys: PushKeys,
): Promise<void> {
  const { error } = await client.rpc('save_push_subscription', {
    p_endpoint: keys.endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
  });
  if (error) throw new Error(error.message);
}

/** Stops the server from sending to this device. Only the account's own rows can be deleted. */
export async function deletePushSubscription(
  client: TypedSupabaseClient,
  endpoint: string,
): Promise<void> {
  const { error } = await client.from('push_subscription').delete().eq('endpoint', endpoint);
  if (error) throw new Error(error.message);
}
