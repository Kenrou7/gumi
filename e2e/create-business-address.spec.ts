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
    await teacher.getByRole('button', { name: 'Editar datos del comercio' }).click();
    await expect(teacher.getByRole('combobox', { name: 'Dirección' })).toHaveValue(
      /^Calle Falsa 123/,
    );
    await expect(teacher.getByText('Ubicación confirmada.')).toBeVisible();
    // Al editar, el mapa del punto guardado aparece solo, sin volver a elegir la sugerencia.
    await expect(teacher.getByLabel('Mapa de la dirección elegida')).toBeVisible();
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
    await teacher.getByRole('button', { name: 'Editar datos del comercio' }).click();
    await expect(teacher.getByRole('combobox', { name: 'Dirección' })).toHaveValue(
      'Corrientes 1234',
    );
    await expect(teacher.getByText('Ubicación confirmada.')).toBeHidden();
    await expect(teacher.getByText(/^Sin ubicación/)).toBeVisible();
  });

  await test.step('con el teclado: Escape cierra las sugerencias, flechas + Enter eligen una', async () => {
    const teacher = await (await browser.newContext()).newPage();
    await fakeGeocoder(teacher, POINT);
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Teclado');
    await createBusiness(teacher, { name: `Teclado ${RUN_ID}`, slug: `e2e-teclado-${RUN_ID}` });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Datos del comercio');
    await teacher.getByRole('button', { name: 'Editar datos del comercio' }).click();
    const address = teacher.getByRole('combobox', { name: 'Dirección' });
    await address.fill(FAKE_ADDRESS);
    const suggestions = teacher.getByRole('listbox', { name: 'Sugerencias de dirección' });
    await expect(suggestions.getByRole('option')).toHaveCount(1);
    await address.press('Escape');
    await expect(suggestions).toBeHidden();
    await address.press('ArrowDown');
    await expect(suggestions.getByRole('option', { selected: true })).toBeVisible();
    await address.press('Enter');
    await expect(teacher.getByText('Ubicación confirmada.')).toBeVisible();
    await expect(suggestions).toBeHidden();
    await expect(address).toHaveValue(/^Calle Falsa 123/);
  });
});
