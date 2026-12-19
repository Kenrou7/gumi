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
const WITH_POINT = { slug: `e2e-llegar-${RUN_ID}`, name: `Llegar ${RUN_ID}` };
const WITHOUT_ADDRESS = { slug: `e2e-sindir-${RUN_ID}`, name: `Sin dirección ${RUN_ID}` };
const POINT = { latitude: -34.60372, longitude: -58.38159 };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

/** The geocoder lives behind an Edge Function that calls the internet: answer it locally. */
async function fakeGeocoder(page: Page) {
  await page.route('**/functions/v1/geocode-address', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    await route.fulfill({
      headers: CORS,
      json: {
        suggestions: [{ street: 'Calle Falsa', housenumber: '123', city: 'CABA', ...POINT }],
      },
    });
  });
}

/** Records what the page opens instead of opening a tab. */
async function captureWindowOpen(page: Page) {
  await page.addInitScript(() => {
    const opened: string[] = [];
    (window as unknown as { opened: string[] }).opened = opened;
    window.open = (url) => {
      opened.push(String(url));
      return null;
    };
  });
}

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** The map image comes from an Edge Function that calls Geoapify: serve a tiny PNG instead. */
async function fakeMapImage(page: Page) {
  await page.route('**/functions/v1/business-map*', (route) =>
    route.fulfill({ contentType: 'image/png', headers: CORS, body: ONE_PIXEL_PNG }),
  );
}

const openedUrls = (page: Page) =>
  page.evaluate(() => (window as unknown as { opened: string[] }).opened);

test('Cómo llegar: con ubicación abre la navegación al punto exacto; sin dirección no se ofrece', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  await test.step('un profe publica un comercio con la dirección elegida del autocompletado y otro sin dirección', async () => {
    const teacher = await (await browser.newContext()).newPage();
    await fakeGeocoder(teacher);
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Llegar');
    await createBusiness(teacher, WITH_POINT);
    await addSlot(teacher, { title: 'Yoga llegar', daysAhead: 3 });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Datos del comercio');
    await teacher.getByLabel('Dirección').fill('Calle Falsa 123');
    await teacher.getByRole('button', { name: /^Usar la dirección Calle Falsa 123/ }).click();
    await expect(teacher.getByText('Ubicación confirmada.')).toBeVisible();
    await teacher.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(teacher.getByText('Guardamos los cambios.')).toBeVisible();

    const other = await (await browser.newContext()).newPage();
    await signInAsNewUser(other, uniqueEmail('prof'), '/');
    await onboard(other, 'Profe Sin Dirección');
    await createBusiness(other, WITHOUT_ADDRESS);
    await addSlot(other, { title: 'Yoga sin dirección', daysAhead: 3 });
    await openBookings(other);
  });

  await test.step('quien entra por el link ve la dirección como link a la navegación con las coordenadas', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    await visitor.getByRole('link', { name: /^Cómo llegar a / }).click();
    await expect
      .poll(() => openedUrls(visitor))
      .toEqual([
        `https://www.google.com/maps/dir/?api=1&destination=${POINT.latitude},${POINT.longitude}`,
      ]);
  });

  await test.step('lo mismo desde "Cómo llegar" del menú ⋮', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    await visitor.getByRole('button', { name: 'Más opciones' }).click();
    await visitor.getByRole('button', { name: 'Cómo llegar' }).click();
    await expect
      .poll(() => openedUrls(visitor))
      .toEqual([
        `https://www.google.com/maps/dir/?api=1&destination=${POINT.latitude},${POINT.longitude}`,
      ]);
  });

  await test.step('el mapa chico es un botón que abre la navegación al mismo punto', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await fakeMapImage(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    await visitor.getByRole('button', { name: /^Mapa: .*Tocá para ver cómo llegar$/ }).click();
    await expect
      .poll(() => openedUrls(visitor))
      .toEqual([
        `https://www.google.com/maps/dir/?api=1&destination=${POINT.latitude},${POINT.longitude}`,
      ]);
  });

  await test.step('sin dirección no hay mapa, ni link ni opción de llegar', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await fakeMapImage(visitor);
    await visitor.goto(`/${WITHOUT_ADDRESS.slug}`);
    await expect(visitor.getByRole('heading', { name: WITHOUT_ADDRESS.name })).toBeVisible();
    await expect(visitor.getByRole('button', { name: /^Mapa: / })).toHaveCount(0);
    await visitor.getByRole('button', { name: 'Más opciones' }).click();
    await expect(visitor.getByRole('button', { name: 'Compartir' })).toBeVisible();
    await expect(visitor.getByRole('button', { name: 'Cómo llegar' })).toHaveCount(0);
    await expect(visitor.getByRole('link', { name: /^Cómo llegar a / })).toHaveCount(0);
  });
});
