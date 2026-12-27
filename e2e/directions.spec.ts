import { expect, test, type Page } from '@playwright/test';

import {
  addSlot,
  createBusiness,
  onboard,
  openBookings,
  openBusinessSection,
  pickBusinessAddress,
} from './support/flows';
import { fakeGeocoder } from './support/geocoder';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const WITH_POINT = { slug: `e2e-llegar-${RUN_ID}`, name: `Llegar ${RUN_ID}` };
const WITHOUT_ADDRESS = { slug: `e2e-sindir-${RUN_ID}`, name: `Sin dirección ${RUN_ID}` };
const POINT = { latitude: -34.60372, longitude: -58.38159 };
// The written address ("Calle Falsa 123, CABA" from the fake geocoder), never the bare point:
// Google turns a point into the nearest address it knows, which can be another one (1VNhlEv2).
const DIRECTIONS =
  'https://www.google.com/maps/dir/?api=1&destination=Calle%20Falsa%20123%2C%20CABA%2C%20Argentina';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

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

test('Cómo llegar: con ubicación abre la navegación a la dirección escrita; sin dirección no se ofrece', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  await test.step('un profe publica un comercio con la dirección elegida del autocompletado y otro sin dirección', async () => {
    const teacher = await (await browser.newContext()).newPage();
    await fakeGeocoder(teacher, POINT);
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Llegar');
    await createBusiness(teacher, WITH_POINT);
    await addSlot(teacher, { title: 'Yoga llegar', daysAhead: 3 });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Datos del comercio');
    await pickBusinessAddress(teacher, 'Calle Falsa 123');

    const other = await (await browser.newContext()).newPage();
    await signInAsNewUser(other, uniqueEmail('prof'), '/');
    await onboard(other, 'Profe Sin Dirección');
    await createBusiness(other, WITHOUT_ADDRESS);
    await addSlot(other, { title: 'Yoga sin dirección', daysAhead: 3 });
    await openBookings(other);
  });

  await test.step('quien entra por el link ve la dirección como link a la navegación a esa dirección', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    await visitor.getByRole('link', { name: /^Cómo llegar a / }).click();
    await expect.poll(() => openedUrls(visitor)).toEqual([DIRECTIONS]);
  });

  await test.step('lo mismo desde "Cómo llegar" del menú ⋮', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    await visitor.getByRole('button', { name: 'Más opciones', exact: true }).click();
    await visitor.getByRole('button', { name: 'Cómo llegar', exact: true }).click();
    await expect.poll(() => openedUrls(visitor)).toEqual([DIRECTIONS]);
  });

  await test.step('el mapa chico es un botón que abre la navegación a la misma dirección', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await captureWindowOpen(visitor);
    await fakeMapImage(visitor);
    await visitor.goto(`/${WITH_POINT.slug}`);
    const map = visitor.getByRole('button', { name: /^Mapa: .*Tocá para ver cómo llegar$/ });
    // The map closes the page: below the address (header) and the list of times.
    await expect(map).toBeVisible();
    const mapTop = (await map.boundingBox())?.y ?? 0;
    const address = await visitor.getByRole('link', { name: /^Cómo llegar a / }).boundingBox();
    const times = await visitor.getByRole('heading', { name: 'Próximos horarios' }).boundingBox();
    expect(address?.y ?? Infinity).toBeLessThan(mapTop);
    expect(times?.y ?? Infinity).toBeLessThan(mapTop);
    await map.click();
    await expect.poll(() => openedUrls(visitor)).toEqual([DIRECTIONS]);
  });

  await test.step('sin dirección no hay mapa, ni link ni opción de llegar', async () => {
    const visitor = await (await browser.newContext()).newPage();
    await fakeMapImage(visitor);
    await visitor.goto(`/${WITHOUT_ADDRESS.slug}`);
    await expect(visitor.getByRole('heading', { name: WITHOUT_ADDRESS.name })).toBeVisible();
    await expect(visitor.getByRole('button', { name: /^Mapa: / })).toHaveCount(0);
    await visitor.getByRole('button', { name: 'Más opciones', exact: true }).click();
    await expect(visitor.getByRole('button', { name: 'Compartir' })).toBeVisible();
    await expect(visitor.getByRole('button', { name: 'Cómo llegar', exact: true })).toHaveCount(0);
    await expect(visitor.getByRole('link', { name: /^Cómo llegar a / })).toHaveCount(0);
  });
});
