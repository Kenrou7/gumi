import { isValidEmail, normalizeEmail } from '@/features/auth/validation';

/** How the person signs in, as shown in "Datos". Supabase reports `email` for the 6-digit code. */
export function signInMethodLabel(provider: string | undefined): string {
  return provider === 'google' ? 'Ingresás con Google' : 'Ingresás con un código por mail';
}

/** Google owns the mail of its accounts; only the ones that sign in with a code can change it. */
export function canChangeEmail(provider: string | undefined): boolean {
  return provider !== 'google';
}

/** Error for the "new mail" field, or undefined when it can be sent. */
export function validateNewEmail(next: string, current: string): string | undefined {
  if (!isValidEmail(next)) return 'Revisá el mail: parece que falta algo.';
  if (normalizeEmail(next) === normalizeEmail(current)) return 'Ese ya es tu mail.';
  return undefined;
}

/** Friendly text for a failed change. A taken mail gets a generic message: it must not confirm who has an account. */
export function emailChangeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/already|registered|exists|taken/i.test(message))
    return 'No pudimos usar ese mail. Probá con otro.';
  if (/expired|invalid/i.test(message))
    return 'El código no es correcto o ya venció. Pedí uno nuevo.';
  if (/rate|seconds|too many/i.test(message))
    return 'Esperá un momento antes de pedir otro código.';
  return 'No pudimos cambiar tu mail. Probá de nuevo.';
}

/**
 * Friendly text for a failed password change. The password rules live on the server
 * (supabase/config.jsonc), so the UI doesn't repeat their numbers.
 */
export function passwordChangeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/weak|pwned|leak|characters|should contain|at least/i.test(message))
    return 'Esa contraseña no es lo bastante segura. Probá con una más larga, con letras y números, que no sea una conocida.';
  if (/same/i.test(message)) return 'Elegí una contraseña distinta de la actual.';
  if (/nonce|expired|invalid/i.test(message))
    return 'El código no es correcto o ya venció. Pedí uno nuevo.';
  if (/rate|seconds|too many/i.test(message))
    return 'Esperá un momento antes de pedir otro código.';
  return 'No pudimos guardar tu contraseña. Probá de nuevo.';
}
