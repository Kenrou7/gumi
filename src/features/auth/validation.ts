const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

export type ProfileInput = { fullName: string };
export type ProfileErrors = Partial<Record<keyof ProfileInput, string>>;

/** The name is required. Empty result means valid. */
export function validateProfile({ fullName }: ProfileInput): ProfileErrors {
  const errors: ProfileErrors = {};
  if (fullName.trim().length === 0) errors.fullName = 'Contanos cómo te llamás.';
  return errors;
}

/**
 * The name an identity provider already gave us (Google fills `full_name` and `name`), or ''.
 * Email sign-ins carry no name, so the onboarding asks for it.
 */
export function nameFromMetadata(metadata: Record<string, unknown> | undefined): string {
  for (const key of ['full_name', 'name']) {
    const value = metadata?.[key];
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return '';
}

/** "Ana María Pérez" → "Ana", for a friendly greeting. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}
