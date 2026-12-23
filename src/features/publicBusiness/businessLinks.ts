import { normalizeWhatsapp } from '@/features/payment/paymentLogic';

type Place = { address: string; latitude: number | null; longitude: number | null };

const COUNTRY = 'Argentina';

/** The address as Google should read it: with the country, so it doesn't match one abroad. */
function mapsQuery(address: string): string {
  const withCountry = /\bargentina\b/i.test(address) ? address : `${address}, ${COUNTRY}`;
  return encodeURIComponent(withCountry);
}

/**
 * Google Maps link to get to a shop, null without an address (nothing to offer). Shops that picked
 * a suggestion get navigation to their written address, not to the coordinates: with only a point
 * Google shows (and goes to) the nearest address it knows, which can be another number or street
 * (1VNhlEv2). Older shops, typed by hand, get a search so the visitor can check the match.
 */
export function directionsUrl({ address, latitude, longitude }: Place): string | null {
  const query = address.trim();
  if (query === '') return null;
  if (latitude !== null && longitude !== null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery(query)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${mapsQuery(query)}`;
}

/** WhatsApp chat for a phone; null when the number can't be normalized to the AR mobile format. */
export function whatsappUrl(phone: string): string | null {
  const number = normalizeWhatsapp(phone);
  return number ? `https://wa.me/${number}` : null;
}
