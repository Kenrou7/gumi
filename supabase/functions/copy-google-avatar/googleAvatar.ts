// Lógica pura de la copia de la foto de Google (sin APIs de Deno, para poder testearla con jest).

/** Google sirve las fotos de perfil desde estos hosts; cualquier otro se rechaza (SSRF). */
const GOOGLE_PHOTO_HOST = /^lh[0-9]+\.googleusercontent\.com$/;
/** Lado de la foto que guardamos: el mismo que el de las fotos subidas a mano. */
export const GOOGLE_AVATAR_SIZE_PX = 256;
export const MAX_AVATAR_BYTES = 512 * 1024;

type Identity = { provider?: string; identity_data?: Record<string, unknown> | null };

/** Solo https y solo hosts de fotos de Google. Devuelve la URL pedida en 256 px cuadrados, o null. */
export function googlePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return null;
  if (!GOOGLE_PHOTO_HOST.test(url.hostname)) return null;
  // El tamaño va como sufijo "=s96-c" en la ruta; se reemplaza por el nuestro (recorte cuadrado).
  const base = url.pathname.replace(/=[^/=]*$/, '');
  // "-rj" fuerza JPEG: sin eso Google puede devolver PNG o WebP y la copia se rechazaba.
  return `https://${url.hostname}${base}=s${GOOGLE_AVATAR_SIZE_PX}-c-rj`;
}

/**
 * La foto sale de la identidad de Google de la cuenta (la completa Supabase al iniciar sesión),
 * no de `user_metadata`, que la propia persona puede editar con cualquier URL.
 */
export function googlePhotoFromIdentities(
  identities: Identity[] | null | undefined,
): string | null {
  const google = (identities ?? []).find((identity) => identity.provider === 'google');
  const data = google?.identity_data;
  if (!data) return null;
  return googlePhotoUrl(data.avatar_url) ?? googlePhotoUrl(data.picture);
}

/** Una foto subida por la persona nunca se pisa sola: solo con pedido explícito (`replace`). */
export function shouldCopyGoogleAvatar(hasOwnAvatar: boolean, replace: boolean): boolean {
  return replace || !hasOwnAvatar;
}

/** JPEG real (firma FFD8FF) y dentro del límite del bucket. */
export function isAcceptableJpeg(bytes: Uint8Array): boolean {
  return (
    bytes.length > 3 &&
    bytes.length <= MAX_AVATAR_BYTES &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}
