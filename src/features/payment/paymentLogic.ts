export const ALIAS_PATTERN = /^[A-Za-z0-9.-]{6,20}$/;
export const MAX_INSTRUCTIONS = 200;
export const MAX_HOLDER = 80;

// Weights of the Argentine CBU check digits: block 1 (bank + branch, 8 digits) and block 2 (account, 14 digits).
const BLOCK_ONE_WEIGHTS = [7, 1, 3, 9, 7, 1, 3];
const BLOCK_TWO_WEIGHTS = [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3];

function checkDigit(digits: string, weights: number[]): number {
  const sum = weights.reduce((acc, weight, i) => acc + weight * Number(digits[i]), 0);
  return (10 - (sum % 10)) % 10;
}

/** A 22-digit CBU/CVU whose two check digits match. */
export function isValidCbu(value: string): boolean {
  if (!/^\d{22}$/.test(value)) return false;
  return (
    checkDigit(value.slice(0, 7), BLOCK_ONE_WEIGHTS) === Number(value[7]) &&
    checkDigit(value.slice(8, 21), BLOCK_TWO_WEIGHTS) === Number(value[21])
  );
}

/** Message for a bad alias / CBU / CVU; undefined when it is fine. */
export function validatePaymentKey(text: string): string | undefined {
  const value = text.trim();
  if (value === '') return 'Poné tu alias o tu CBU/CVU.';
  if (/^\d+$/.test(value)) {
    if (value.length !== 22) return 'El CBU/CVU tiene 22 dígitos.';
    return isValidCbu(value) ? undefined : 'Ese CBU/CVU no es válido: revisá los números.';
  }
  return ALIAS_PATTERN.test(value)
    ? undefined
    : 'El alias va de 6 a 20 caracteres: letras, números, punto o guion.';
}

/**
 * Argentine mobile → "549" + 10 digits (the form wa.me wants), or null when it can't be one.
 * Accepts "+54 9 11 5555-1234", "54 11 5555 1234", "011 5555-1234" and "11 5555 1234".
 */
export function normalizeWhatsapp(text: string): string | null {
  let digits = text.replace(/[\s().+-]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('54')) {
    // The mobile "9" only appears after the country code.
    digits = digits.slice(2).replace(/^9(?=\d{10}$)/, '');
  }
  digits = digits.replace(/^0/, '');
  // "11 15 5555 1234": the local mobile prefix "15" sits right after a 2-4 digit area code.
  if (digits.length === 12) {
    const at = [2, 3, 4].find((k) => digits.slice(k, k + 2) === '15');
    if (at !== undefined) digits = digits.slice(0, at) + digits.slice(at + 2);
  }
  // Area codes never start with 0 or 9.
  return /^[1-8]\d{9}$/.test(digits) ? `549${digits}` : null;
}

export function validateWhatsapp(text: string): string | undefined {
  if (text.trim() === '') return 'Poné el celular donde te mandan los comprobantes.';
  return normalizeWhatsapp(text)
    ? undefined
    : 'Poné un celular argentino con código de área, por ejemplo +54 9 11 5555-1234.';
}

export type PaymentDraft = {
  paymentKey: string;
  holderName: string;
  whatsapp: string;
  instructions: string;
};
export type PaymentErrors = Partial<Record<keyof PaymentDraft, string>>;

export function validatePaymentDraft(draft: PaymentDraft): PaymentErrors {
  const errors: PaymentErrors = {};
  const key = validatePaymentKey(draft.paymentKey);
  if (key) errors.paymentKey = key;
  const holder = draft.holderName.trim();
  if (holder === '') errors.holderName = 'Poné el nombre del titular de la cuenta.';
  else if (holder.length > MAX_HOLDER) errors.holderName = `Máximo ${MAX_HOLDER} caracteres.`;
  const whatsapp = validateWhatsapp(draft.whatsapp);
  if (whatsapp) errors.whatsapp = whatsapp;
  if (draft.instructions.length > MAX_INSTRUCTIONS) {
    errors.instructions = `Máximo ${MAX_INSTRUCTIONS} caracteres.`;
  }
  return errors;
}

/** Link that opens a WhatsApp chat with the teacher; `whatsapp` is the stored "549…" number. */
export function whatsappLink(whatsapp: string, message?: string): string {
  const base = `https://wa.me/${whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** "+54 9 11 5555-1234" from the stored number, for showing it back. */
export function formatWhatsapp(whatsapp: string): string {
  const local = whatsapp.slice(3);
  return `+54 9 ${local.slice(0, 2)} ${local.slice(2, 6)}-${local.slice(6)}`;
}
