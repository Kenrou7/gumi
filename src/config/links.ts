/** Public address of the web app: the link and QR a business shares with its students. */
export const PUBLIC_APP_URL = 'https://gumi.app';

export function businessUrl(slug: string): string {
  return `${PUBLIC_APP_URL}/${slug}`;
}
