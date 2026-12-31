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

/**
 * Argentine mobile number → "+54 9 11 5555-1234", or null when it isn't one.
 * Accepts what people type: with or without +54, the 9, a leading 0 or the "15" prefix.
 * Same rule as the `profile_phone_check` constraint (54 + 9 + 10 digits).
 */
export function formatArgentinePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('54')) digits = digits.slice(2);
  if (digits.startsWith('9') && digits.length === 11) digits = digits.slice(1);
  if (digits.startsWith('0')) digits = digits.slice(1);
  // Old style "11 15 5555 1234": the 15 replaces the 9 and sits after the area code.
  if (digits.length === 12) {
    const area = digits.startsWith('11') ? 2 : 3;
    if (digits.slice(area, area + 2) === '15')
      digits = digits.slice(0, area) + digits.slice(area + 2);
  }
  if (digits.length !== 10) return null;
  const areaLength = digits.startsWith('11') ? 2 : 3;
  const area = digits.slice(0, areaLength);
  const number = digits.slice(areaLength);
  const split = number.length - 4;
  return `+54 9 ${area} ${number.slice(0, split)}-${number.slice(split)}`;
}

export type ContactInput = { phone: string; useStaffPhone: boolean; staffPhone: string };
export type ContactErrors = Partial<Record<'phone' | 'staffPhone', string>>;

const PHONE_ERROR = 'Revisá el número: código de área y número, por ejemplo 11 5555-1234.';

/**
 * The phone is optional; what is filled in must be valid. With "other contact data as teacher"
 * on, that second phone is required. Empty result means valid.
 */
export function validateContact({ phone, useStaffPhone, staffPhone }: ContactInput): ContactErrors {
  const errors: ContactErrors = {};
  if (phone.trim() && !formatArgentinePhone(phone)) errors.phone = PHONE_ERROR;
  if (useStaffPhone && !formatArgentinePhone(staffPhone)) errors.staffPhone = PHONE_ERROR;
  return errors;
}

/** What the Google row in "Seguridad" offers, given the providers linked to the account. */
export type GoogleLinkState = 'notLinked' | 'linked' | 'onlyWayIn';

/** Google can only be unlinked while another way in (the mailed code) is linked: never lock the person out. */
export function googleLinkState(linkedProviders: string[]): GoogleLinkState {
  if (!linkedProviders.includes('google')) return 'notLinked';
  return linkedProviders.some((provider) => provider !== 'google') ? 'linked' : 'onlyWayIn';
}

/** What pausing the account does, spelled out before the person confirms. Never empty. */
export function deactivationWarning(upcomingBookings: number): string {
  const lines = [
    'Tu cuenta queda oculta para los comercios donde te sumaste y se cierra tu sesión.',
  ];
  if (upcomingBookings > 0) {
    lines.push(
      upcomingBookings === 1
        ? 'Se cancela tu reserva futura y te devolvemos el crédito, sin penalidad.'
        : `Se cancelan tus ${upcomingBookings} reservas futuras y te devolvemos los créditos, sin penalidad.`,
    );
  }
  lines.push(
    'Para volver, entrá de nuevo y reactivala: vuelve todo menos las reservas canceladas.',
  );
  return lines.join(' ');
}

/** Readable JSON of the export, with the date in the name so repeated downloads don't collide. */
export function dataExportFile(data: unknown, now: Date): { name: string; content: string } {
  return {
    name: `mis-datos-gumi-${now.toISOString().slice(0, 10)}.json`,
    content: JSON.stringify(data, null, 2),
  };
}

/** The word the person types to confirm deleting the account (the Edge Function demands it too). */
export const DELETE_CONFIRMATION = 'ELIMINAR';

/** Stray spaces and case don't matter: the point is to make the person stop and read. */
export function isDeleteConfirmed(typed: string): boolean {
  return typed.trim().toUpperCase() === DELETE_CONFIRMATION;
}

/** What deleting the account does and doesn't do, spelled out before confirming. Never empty. */
export function deletionWarning(upcomingBookings: number): string {
  const lines = [
    'Se borran tu nombre, mail, teléfono y foto. No se puede deshacer.',
    // Fixed on purpose: "Alumno eliminado" is the literal name the database stores (and the privacy policy quotes).
    'Los comercios donde te sumaste siguen viendo las reservas y los créditos del pasado como "Alumno eliminado".',
    'Los créditos que no usaste se pierden.',
  ];
  if (upcomingBookings > 0) {
    lines.push(
      upcomingBookings === 1
        ? 'Se cancela tu reserva futura, sin penalidad.'
        : `Se cancelan tus ${upcomingBookings} reservas futuras, sin penalidad.`,
    );
  }
  return lines.join(' ');
}

/** What the person sees once the account is gone: the ticket, and whether the mail went out. */
export function deletionReceiptMessage(receipt: {
  ticket: string | null;
  emailSent: boolean;
}): string {
  if (!receipt.ticket) return 'Eliminamos tu cuenta.';
  const mail = receipt.emailSent
    ? 'Te lo mandamos por mail.'
    : 'No pudimos mandarte el mail: anotalo para cualquier reclamo.';
  return `Eliminamos tu cuenta. Número de trámite: ${receipt.ticket}. ${mail}`;
}

/** Friendly text for a failed deletion. */
export function deleteAccountErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message === 'teacher_has_business') return teacherBlockedMessage('eliminar');
  return 'No pudimos eliminar tu cuenta. Probá de nuevo.';
}

/** Where a teacher pauses the business (Datos del comercio): the way out of the account blocks. */
export const TEACHER_BUSINESS_HREF = '/comercio/datos';

/** Why a teacher with an active business can't deactivate or delete the account yet. */
export function teacherBlockedMessage(action: 'desactivar' | 'eliminar'): string {
  return `Para ${action} tu cuenta primero tenés que pausar tu comercio.`;
}

/** A teacher is only blocked while the business is active (still loading counts as active). */
export function isBlockedByBusiness(
  isTeacher: boolean,
  business: { pausedAt: string | null } | null,
): boolean {
  return isTeacher && !business?.pausedAt;
}

export function googleLinkErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/already|exists|linked/i.test(message))
    return 'Esa cuenta de Google no se pudo vincular. Probá con otra.';
  if (/at least 2|minimum|only/i.test(message))
    return 'No podés desvincular Google: es tu única forma de entrar.';
  return 'No pudimos completar el cambio. Probá de nuevo.';
}
