/** Why a profile photo could not be saved, so the person knows what to change. */
export type AvatarFailure =
  'unreadable' | 'too_big' | 'format' | 'network' | 'denied' | 'unavailable' | 'unknown';

export class AvatarError extends Error {
  constructor(
    readonly failure: AvatarFailure,
    detail: string,
  ) {
    super(detail);
    this.name = 'AvatarError';
  }
}

const MESSAGES: Record<AvatarFailure, string> = {
  unreadable:
    'No pudimos leer esa imagen: el archivo puede estar dañado o ser de un formato raro (probá con JPG o PNG).',
  too_big: 'La foto es demasiado pesada. Probá con una más chica.',
  format: 'Ese formato no se puede usar. Subí una foto JPG o PNG.',
  network: 'Parece que no hay conexión. Revisá internet y probá de nuevo.',
  denied: 'Tu sesión no tiene permiso para guardar la foto. Salí y volvé a entrar.',
  unavailable: 'El guardado de fotos no está disponible por ahora. Probá más tarde.',
  unknown: 'No pudimos guardar tu foto por un error nuestro. Probá de nuevo en un rato.',
};

export function avatarErrorMessage(cause: unknown): string {
  const message =
    MESSAGES[cause instanceof AvatarError ? cause.failure : classifyStorageMessage(cause)];
  // Show the technical reason too, so a report says why it failed and not only that it did.
  const detail = cause instanceof Error ? cause.message.trim().slice(0, 120) : '';
  return detail ? `${message} (Detalle: ${detail})` : message;
}

/** Maps what Supabase Storage (or fetch) says to a reason a person can act on. */
export function classifyStorageMessage(cause: unknown): AvatarFailure {
  const text = cause instanceof Error ? cause.message : String(cause);
  if (/maximum allowed size|too large|payload|413/i.test(text)) return 'too_big';
  if (/mime type|not supported|invalid.*type/i.test(text)) return 'format';
  if (/failed to fetch|network|load failed|timed? ?out/i.test(text)) return 'network';
  if (/row-level security|unauthorized|jwt|not authenticated|403|401/i.test(text)) return 'denied';
  if (/bucket not found|404/i.test(text)) return 'unavailable';
  return 'unknown';
}
