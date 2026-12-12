import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { AVATAR_BUCKET, newAvatarPath } from './avatarLogic';

export async function loadAvatarPath(
  client: TypedSupabaseClient,
  userId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from('profile')
    .select('avatar_path')
    .eq('user_id', userId)
    .single();
  if (error) throw new Error(error.message);
  return data.avatar_path;
}

/** Uploads the (already cropped) JPEG, points the profile at it and drops the previous file. */
export async function uploadAvatar(
  client: TypedSupabaseClient,
  userId: string,
  jpeg: ArrayBuffer,
  previousPath: string | null,
): Promise<string> {
  const path = newAvatarPath(userId, new Date());
  const upload = await client.storage
    .from(AVATAR_BUCKET)
    .upload(path, jpeg, { contentType: 'image/jpeg' });
  if (upload.error) throw new Error(upload.error.message);
  await setAvatarPath(client, userId, path);
  await removeStoredFile(client, previousPath);
  return path;
}

export async function removeAvatar(
  client: TypedSupabaseClient,
  userId: string,
  currentPath: string | null,
): Promise<void> {
  await setAvatarPath(client, userId, null);
  await removeStoredFile(client, currentPath);
}

async function setAvatarPath(
  client: TypedSupabaseClient,
  userId: string,
  path: string | null,
): Promise<void> {
  const { error } = await client
    .from('profile')
    .update({ avatar_path: path })
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

/** An orphaned file is harmless (nobody points at it), so a failed cleanup is only logged. */
async function removeStoredFile(client: TypedSupabaseClient, path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await client.storage.from(AVATAR_BUCKET).remove([path]);
  if (error) console.error('No se pudo borrar la foto anterior', error.message);
}
