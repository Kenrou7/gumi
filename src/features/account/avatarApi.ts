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

export type GoogleCopyResult = { copied: true; path: string } | { copied: false };

/**
 * Asks the server to copy the Google photo into our storage (it reads the URL from the account's
 * Google identity, never from us). Without `replace` an own photo is never overwritten.
 */
export async function copyGoogleAvatar(
  client: TypedSupabaseClient,
  replace: boolean,
): Promise<GoogleCopyResult> {
  const { data, error } = await client.functions.invoke<{ copied: boolean; path?: string }>(
    'copy-google-avatar',
    { body: { replace } },
  );
  if (error) throw new Error(await describeFunctionError(error));
  return data?.copied && data.path ? { copied: true, path: data.path } : { copied: false };
}

/**
 * supabase-js only says "non-2xx status code"; the function's JSON body has the real reason
 * (`error` + `detail`), so the person and a bug report can see why the copy failed.
 */
async function describeFunctionError(error: {
  message: string;
  context?: unknown;
}): Promise<string> {
  const context = error.context;
  if (!(context instanceof Response)) return error.message;
  try {
    const body = (await context.clone().json()) as { error?: string; detail?: string };
    const parts = [body.error, body.detail].filter(Boolean);
    return parts.length > 0 ? parts.join(': ') : error.message;
  } catch {
    return `${error.message} (${context.status})`;
  }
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
