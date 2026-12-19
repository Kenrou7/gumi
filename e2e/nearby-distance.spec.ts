import { expect, test, type Page } from '@playwright/test';

import {
  addSlot,
  createBusiness,
  onboard,
  openBookings,
  openBusinessSection,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
// Names in the opposite order of distance, so "Más cerca" visibly differs from the name order.
const SHOPS = [
  { slug: `e2e-cerca-${RUN_ID}`, name: `Zeta ${RUN_ID}`, latitude: -34.6, longitude: -58.39 },
  { slug: `e2e-lejos-${RUN_ID}`, name: `Alfa ${RUN_ID}`, latitude: -34.7, longitude: -58.4 },
];
// The student stands about 0,9 km from Zeta and 11 km from Alfa.
const STUDENT_AT = { latitude: -34.6, longitude: -58.4 };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** The geocoder lives behind an Edge Function that calls the internet: answer it locally. */
async function fakeGeocoder(page: Page, point: { latitude: number; longitude: number }) {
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

async function publishShop(page: Page, shop: (typeof SHOPS)[number]) {
  await fakeGeocoder(page, shop);
  await signInAsNewUser(page, uniqueEmail('prof'), '/');
  await onboard(page, `Profe ${shop.name}`);
  await createBusiness(page, { name: shop.name, slug: shop.slug });
  await addSlot(page, { title: `Yoga ${shop.name}`, daysAhead: 3 });
  await openBookings(page);
  await openBusinessSection(page, 'Datos del comercio');
  await page.getByLabel('Dirección').fill('Calle Falsa 123');
  await page.getByRole('button', { name: /^Usar la dirección Calle Falsa 123/ }).click();
  await expect(page.getByText('Ubicación confirmada.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText('Guardamos los cambios.')).toBeVisible();
}

async function openExplore(page: Page) {
  await page.getByRole('tab', { name: 'Comercios' }).click();
  await page.getByLabel('Buscar comercio').fill(RUN_ID);
}

test('Explorar: pide la ubicación solo al tocar, muestra distancias y ordena por cercanía sin enviarla', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  for (const shop of SHOPS) {
    await publishShop(await (await browser.newContext()).newPage(), shop);
  }

  const context = await browser.newContext({
    geolocation: STUDENT_AT,
    permissions: ['geolocation'],
  });
  const student = await context.newPage();
  const sent: string[] = [];
  student.on('request', (request) => {
    if (request.url().includes(':54321')) sent.push(`${request.url()} ${request.postData() ?? ''}`);
  });
  await signInAsNewUser(student, uniqueEmail('alu'), '/');
  await onboard(student, 'Alumna Cercanía');
  await openExplore(student);

  const rows = student.getByRole('link', { name: new RegExp(RUN_ID) });
  await test.step('al abrir no se pide nada: sin distancias y por nombre', async () => {
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText(`Alfa ${RUN_ID}`);
    await expect(student.getByText(/^a \d/)).toHaveCount(0);
    await expect(student.getByRole('button', { name: 'Usar mi ubicación' })).toBeVisible();
  });

  await test.step('"Más cerca" pide la ubicación, ordena y muestra "a X km"', async () => {
    await student.getByRole('radio', { name: 'Más cerca' }).click();
    await expect(rows.first()).toContainText(`Zeta ${RUN_ID}`);
    await expect(rows.first()).toContainText('a 900 m');
    await expect(rows.last()).toContainText(`Alfa ${RUN_ID}`);
    await expect(rows.last()).toContainText('a 11 km');
    await expect(student.getByText(/no se guarda ni se envía/)).toBeVisible();
  });

  await test.step('volver a "Nombre" conserva las distancias', async () => {
    await student.getByRole('radio', { name: 'Nombre' }).click();
    await expect(rows.first()).toContainText(`Alfa ${RUN_ID}`);
    await expect(rows.first()).toContainText('a 11 km');
  });

  await test.step('la ubicación nunca viajó a la base', async () => {
    const leaked = sent.filter(
      (line) => line.includes(String(STUDENT_AT.latitude)) && !line.includes('/auth/'),
    );
    expect(leaked).toEqual([]);
  });
});

test('Explorar: sin permiso se ve igual que antes y se puede volver a pedir', async ({
  browser,
}) => {
  const student = await (await browser.newContext({ permissions: [] })).newPage();
  await signInAsNewUser(student, uniqueEmail('alu'), '/');
  await onboard(student, 'Alumna Sin Permiso');
  await openExplore(student);

  await student.getByRole('radio', { name: 'Más cerca' }).click();
  await expect(student.getByText(/no diste permiso/)).toBeVisible();
  await expect(student.getByText(/^a \d/)).toHaveCount(0);
  await expect(student.getByRole('button', { name: 'Probar de nuevo' })).toBeVisible();
});
