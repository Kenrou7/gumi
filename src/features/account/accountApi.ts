import { normalizeEmail } from '@/features/auth/validation';
import type { TypedSupabaseClient } from '@/lib/supabase/client';

/** Sends a 6-digit code to the new mail; the change only applies once it is confirmed. */
export async function requestEmailChange(
  client: TypedSupabaseClient,
  newEmail: string,
): Promise<void> {
  const { error } = await client.auth.updateUser({ email: normalizeEmail(newEmail) });
  if (error) throw new Error(error.message);
}

export async function confirmEmailChange(
  client: TypedSupabaseClient,
  newEmail: string,
  code: string,
): Promise<void> {
  const { error } = await client.auth.verifyOtp({
    email: normalizeEmail(newEmail),
    token: code,
    type: 'email_change',
  });
  if (error) throw new Error(error.message);
}

export async function loadProfileName(
  client: TypedSupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await client
    .from('profile')
    .select('full_name')
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(error.message);
  return data.full_name;
}

export async function updateProfileName(
  client: TypedSupabaseClient,
  userId: string,
  fullName: string,
): Promise<void> {
  const { error } = await client
    .from('profile')
    .update({ full_name: fullName.trim() })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}
