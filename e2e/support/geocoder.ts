import type { Page } from '@playwright/test';

export type Point = { latitude: number; longitude: number };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** The suggestion every fake lookup returns: pick it with `Usar la dirección Calle Falsa 123`. */
export const FAKE_ADDRESS = 'Calle Falsa 123';

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** The map preview of a picked address comes from `business-map` (POST), which calls Geoapify. */
export async function fakeMapPreview(page: Page) {
  await page.route('**/functions/v1/business-map', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({ contentType: 'image/png', headers: CORS, body: ONE_PIXEL_PNG });
  });
}

/** The geocoder lives behind an Edge Function that calls the internet: answer it locally. */
export async function fakeGeocoder(page: Page, point: Point) {
  await fakeMapPreview(page);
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
