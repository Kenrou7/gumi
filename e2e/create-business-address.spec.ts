import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBookings, openBusinessSection } from './support/flows';
import { FAKE_ADDRESS, fakeGeocoder } from './support/geocoder';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const POINT = { latitude: -34.60372, longitude: -58.38159 };

test('crear el comercio: la dirección elegida de las sugerencias queda con su ubicación; a mano, sin ubicación', async ({
  browser,
}) => {
  test.setTimeout(180_000);

  await test.step('eligiendo una sugerencia, Datos del comercio muestra la ubicación confirmada', async () => {
    const teacher = await (await browser.newContext()).newPage();
    await fakeGeocoder(teacher, POINT);
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Con Mapa');
    await createBusiness(teacher, {
      name: `Con mapa ${RUN_ID}`,
      slug: `e2e-conmapa-${RUN_ID}`,
      address: FAKE_ADDRESS,
      pickSuggestion: true,
    });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Datos del comercio');
    await expect(teacher.getByRole('textbox', { name: 'Dirección' })).toHaveValue(
      /^Calle Falsa 123/,
    );
    await expect(teacher.getByText('Ubicación confirmada.')).toBeVisible();
  });

  await test.step('escribiendo la dirección sin elegir sugerencia, se crea sin ubicación', async () => {
    const teacher = await (await browser.newContext()).newPage();
    await fakeGeocoder(teacher, POINT);
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe A Mano');
    await createBusiness(teacher, {
      name: `A mano ${RUN_ID}`,
      slug: `e2e-amano-${RUN_ID}`,
      address: 'Corrientes 1234',
    });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Datos del comercio');
    await expect(teacher.getByRole('textbox', { name: 'Dirección' })).toHaveValue(
      'Corrientes 1234',
    );
    await expect(teacher.getByText('Ubicación confirmada.')).toBeHidden();
    await expect(teacher.getByText(/^Sin ubicación/)).toBeVisible();
  });
});
