import { normalizeWhatsapp } from '@/features/payment/paymentLogic';

/** Google Maps search for an address; null when there is no address to look for. */
export function mapsUrl(address: string): string | null {
  const query = address.trim();
  if (query === '') return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** WhatsApp chat for a phone; null when the number can't be normalized to the AR mobile format. */
export function whatsappUrl(phone: string): string | null {
  const number = normalizeWhatsapp(phone);
  return number ? `https://wa.me/${number}` : null;
}
