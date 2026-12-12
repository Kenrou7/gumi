import type { TypedSupabaseClient } from '@/lib/supabase/client';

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
