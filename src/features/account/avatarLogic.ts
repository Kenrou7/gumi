export const AVATAR_BUCKET = 'avatars';
/** Side of the square photo we store: sharp in the big viewer, ~40 KB. Old 256 px ones stay. */
export const AVATAR_SIZE_PX = 512;
export const AVATAR_JPEG_QUALITY = 0.8;

export type SquareCrop = { originX: number; originY: number; width: number; height: number };

/** The largest centered square of an image, so nothing is stretched. */
export function centerSquare(width: number, height: number): SquareCrop {
  const side = Math.min(width, height);
  return {
    originX: Math.floor((width - side) / 2),
    originY: Math.floor((height - side) / 2),
    width: side,
    height: side,
  };
}

/** Up to two letters: first name and last name. A single word gives a single letter. */
export function initialsOf(fullName: string): string {
  const letters = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => Array.from(word).slice(0, 1).join(''));
  if (letters.length === 0) return '?';
  const [first, ...rest] = letters;
  return (first + (rest.at(-1) ?? '')).toLocaleUpperCase('es-AR');
}

/** Every upload gets a new name, so a changed photo never shows a stale cached one. */
export function newAvatarPath(userId: string, now: Date): string {
  return `${userId}/${now.getTime()}.jpg`;
}

/** Where the public bucket serves a stored photo from. */
export function avatarUrl(supabaseUrl: string, path: string): string {
  return publicStorageUrl(supabaseUrl, AVATAR_BUCKET, path);
}

/** Public URL of a file in any public bucket (profile photos, shop logos). */
export function publicStorageUrl(supabaseUrl: string, bucket: string, path: string): string {
  return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${path}`;
}
