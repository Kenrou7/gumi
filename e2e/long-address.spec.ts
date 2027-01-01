import { expect, test, type Page } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings, reserveAndPay } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-dir-${RUN_ID}`;
const ADDRESS = 'Amenábar 2529, Buenos Aires, Ciudad Autónoma de Buenos Aires';
const PHONE = { viewport: { width: 360, height: 780 } };

/** The address must end inside the 360 px screen (MduHlLjE: it spilled out of the card). */
async function expectAddressInside(page: Page) {
  const address = page.getByText(ADDRESS).first();
  await expect(address).toBeVisible();
  const box = await address.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(PHONE.viewport.width);
}

test('una dirección larga queda dentro de la tarjeta en el celular', async ({ browser }) => {
  const teacher = await (await browser.newContext(PHONE)).newPage();
  const student = await (await browser.newContext(PHONE)).newPage();

  await test.step('un profe publica un comercio con dirección larga', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Dirección');
    await createBusiness(teacher, { name: `Barracas ${RUN_ID}`, slug: SLUG, address: ADDRESS });
    await addSlot(teacher, { title: 'Alfarería', daysAhead: 3 });
    await openBookings(teacher);
  });

  await test.step('Explorar y la página del comercio la muestran adentro', async () => {
    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Dirección');
    await student.goto('/explorar');
    await student.getByLabel('Buscar comercio').fill(RUN_ID);
    await expectAddressInside(student);
    await student.goto(`/${SLUG}`);
    await expectAddressInside(student);
  });

  await test.step('Mis comercios también', async () => {
    await reserveAndPay(student);
    await student.goto('/explorar');
    await student.getByRole('radio', { name: 'Mis comercios' }).click();
    await expectAddressInside(student);
  });
});
