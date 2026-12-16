import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { LOGO_BUCKET, newLogoPath } from './logoLogic';

/** Uploads the (already cropped) JPEG, points the shop at it and drops the previous file. */
export async function uploadLogo(
  client: TypedSupabaseClient,
  businessId: string,
  jpeg: ArrayBuffer,
  previousPath: string | null,
): Promise<string> {
  const path = newLogoPath(businessId, new Date());
  const upload = await client.storage
    .from(LOGO_BUCKET)
    .upload(path, jpeg, { contentType: 'image/jpeg' });
  if (upload.error) throw new Error(upload.error.message);
  await setLogoPath(client, businessId, path);
  await removeStoredFile(client, previousPath);
  return path;
}

export async function removeLogo(
  client: TypedSupabaseClient,
  businessId: string,
  currentPath: string | null,
): Promise<void> {
  await setLogoPath(client, businessId, null);
  await removeStoredFile(client, currentPath);
}

async function setLogoPath(
  client: TypedSupabaseClient,
  businessId: string,
  path: string | null,
): Promise<void> {
  const { error } = await client.from('business').update({ logo_path: path }).eq('id', businessId);
  if (error) throw new Error(error.message);
}

/** An orphaned file is harmless (nobody points at it), so a failed cleanup is only logged. */
async function removeStoredFile(client: TypedSupabaseClient, path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await client.storage.from(LOGO_BUCKET).remove([path]);
  if (error) console.error('No se pudo borrar el logo anterior', error.message);
}
