const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{6,20}$/;

export const OTP_LENGTH = 6;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(raw));
}

/** Keeps only the digits (people paste "123 456") and caps them at the code length. */
export function normalizeCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

export function isCompleteCode(code: string): boolean {
  return code.length === OTP_LENGTH;
}

export type ProfileInput = { fullName: string; phone: string };
export type ProfileErrors = Partial<Record<keyof ProfileInput, string>>;

/** The phone is optional; the name is required. Empty result means valid. */
export function validateProfile({ fullName, phone }: ProfileInput): ProfileErrors {
  const errors: ProfileErrors = {};
  if (fullName.trim().length === 0) errors.fullName = 'Contanos cómo te llamás.';
  const trimmedPhone = phone.trim();
  if (trimmedPhone.length > 0 && !PHONE_PATTERN.test(trimmedPhone)) {
    errors.phone = 'Revisá el teléfono: solo números, espacios, + y guiones.';
  }
  return errors;
}
