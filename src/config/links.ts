/**
 * Public address of the web app: the link and QR a business shares with its students.
 * Comes from EXPO_PUBLIC_APP_URL (the published domain). Without it, the web app uses the
 * address it is served from, so in local development the QR points to your own machine.
 */
export function publicAppUrl(): string {
  const configured = process.env.EXPO_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) return window.location.origin;
  throw new Error('Falta EXPO_PUBLIC_APP_URL (ver .env.example).');
}

export function businessUrl(slug: string): string {
  return `${publicAppUrl()}/${slug}`;
}
