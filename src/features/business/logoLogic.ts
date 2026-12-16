import { publicStorageUrl } from '@/features/account/avatarLogic';

export const LOGO_BUCKET = 'business-logos';

/** Every upload gets a new name, so a changed logo never shows a stale cached one. */
export function newLogoPath(businessId: string, now: Date): string {
  return `${businessId}/${now.getTime()}.jpg`;
}

/** Where the public bucket serves a stored logo from. */
export function logoUrl(supabaseUrl: string, path: string): string {
  return publicStorageUrl(supabaseUrl, LOGO_BUCKET, path);
}
