import type { Page } from '@playwright/test';

export type Point = { latitude: number; longitude: number };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** The suggestion every fake lookup returns: pick it with `Usar la dirección Calle Falsa 123`. */
export const FAKE_ADDRESS = 'Calle Falsa 123';

/** The geocoder lives behind an Edge Function that calls the internet: answer it locally. */
export async function fakeGeocoder(page: Page, point: Point) {
  await page.route('**/functions/v1/geocode-address', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      headers: CORS,
      json: {
        suggestions: [{ street: 'Calle Falsa', housenumber: '123', city: 'CABA', ...point }],
      },
    });
  });
}
