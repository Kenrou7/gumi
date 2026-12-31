import type { Coordinates } from './locationLogic';

export const NAME_MAX = 80;
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;
export const DESCRIPTION_MAX = 500;
export const ADDRESS_MAX = 200;
/** Same pattern as the `contact_phone` check in the database. */
const PHONE_PATTERN = /^\+?[0-9 ()-]{6,20}$/;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Taller Ñandú Alfarería!" → "taller-nandu-alfareria": the suggested public link for a name. */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '') // "Dani's" → "danis", not "dani-s"
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '');
}

/**
 * What the link field accepts on every keystroke: lowercase letters, numbers and dashes, same length
 * as typed. It never merges or trims dashes, so a trailing "-" survives and the cursor does not jump;
 * the full cleanup (`slugify`) runs when leaving the field or saving.
 */
export function cleanSlugInput(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9-]/g, '-')
    .slice(0, SLUG_MAX);
}

/** The cleaned-up link to offer when what was typed has repeated or edge dashes ("hola----chau"), else null. */
export function slugSuggestion(typed: string): string | null {
  const clean = slugify(typed);
  return clean.length > 0 && clean !== typed ? clean : null;
}

export function slugFormatMessage(suggestion: string): string {
  return `Tu link tiene un formato inválido (sin guiones repetidos ni al borde). Te sugerimos ${suggestion}.`;
}

export type BusinessProfileInput = {
  name: string;
  address: string;
  /** Confirmed point for `address`, or null (no address, or no suggestion picked yet). */
  location: Coordinates | null;
  contactPhone: string;
  description: string;
};
export type BusinessProfileErrors = Partial<Record<keyof BusinessProfileInput, string>>;

/** Name is required; the rest is optional but bounded. Empty result means valid. */
export function validateBusinessProfile(input: BusinessProfileInput): BusinessProfileErrors {
  const errors: BusinessProfileErrors = {};
  const name = input.name.trim();
  if (name.length === 0) errors.name = 'Poné el nombre de tu comercio.';
  else if (name.length > NAME_MAX) errors.name = `Máximo ${NAME_MAX} caracteres.`;
  if (input.address.trim().length > ADDRESS_MAX) {
    errors.address = `Máximo ${ADDRESS_MAX} caracteres.`;
  }
  const phone = input.contactPhone.trim();
  if (phone.length > 0 && !PHONE_PATTERN.test(phone)) {
    errors.contactPhone = 'Usá solo números, espacios, + y guiones (ej. +54 11 5555-1234).';
  }
  if (input.description.trim().length > DESCRIPTION_MAX) {
    errors.description = `Máximo ${DESCRIPTION_MAX} caracteres.`;
  }
  return errors;
}

/** The public link: lowercase letters, numbers and single dashes. Returns an error or null. */
export function validateSlug(slug: string): string | null {
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX || !SLUG_PATTERN.test(slug)) {
    return `Entre ${SLUG_MIN} y ${SLUG_MAX} caracteres: minúsculas, números y guiones.`;
  }
  return null;
}
