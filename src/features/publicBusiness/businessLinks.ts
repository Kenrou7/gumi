import { normalizeWhatsapp } from '@/features/payment/paymentLogic';

type Place = { address: string; latitude: number | null; longitude: number | null };

/**
 * Google Maps link to get to a shop: navigation to the exact point when it has coordinates, a
 * search by address for older shops, null without an address (nothing to offer).
 */
export function directionsUrl({ address, latitude, longitude }: Place): string | null {
  const query = address.trim();
  if (query === '') return null;
  if (latitude !== null && longitude !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** WhatsApp chat for a phone; null when the number can't be normalized to the AR mobile format. */
export function whatsappUrl(phone: string): string | null {
  const number = normalizeWhatsapp(phone);
  return number ? `https://wa.me/${number}` : null;
}
