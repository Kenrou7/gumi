import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection, pickDay } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('disponibilidad: franjas semanales sin solaparse y excepciones por fecha', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('profe'), '/');
  await onboard(page, 'Profe Disponibilidad');
  await createBusiness(page, {
    name: `Estudio Disponibilidad ${RUN_ID}`,
    slug: `e2e-disponibilidad-${RUN_ID}`,
    bookingMode: 'free',
  });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('el viernes se carga con dos franjas', async () => {
    await page.getByRole('button', { name: 'Editar las franjas del viernes' }).click();
    await page.getByRole('button', { name: 'Agregar franja' }).click();
    await page.getByLabel('Desde, franja 1').fill('0800');
    await page.getByLabel('Hasta, franja 1').fill('0900');
    await page.getByRole('button', { name: 'Agregar franja' }).click();
    await page.getByLabel('Desde, franja 2').fill('1600');
    await page.getByLabel('Hasta, franja 2').fill('2000');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos las franjas.')).toBeVisible();
    await expect(page.getByText('8:00 a 9:00 · 16:00 a 20:00')).toBeVisible();
  });

  await test.step('una franja que se pisa con otra no se guarda', async () => {
    await page.getByRole('button', { name: 'Editar las franjas del viernes' }).click();
    await page.getByRole('button', { name: 'Agregar franja' }).click();
    await page.getByLabel('Desde, franja 3').fill('1900');
    await page.getByLabel('Hasta, franja 3').fill('2100');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Se pisa con la franja 2.')).toBeVisible();
    await page.getByRole('button', { name: 'Quitar la franja 3' }).click();
    await page.getByRole('button', { name: 'Quitar la franja 1' }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('16:00 a 20:00', { exact: true })).toBeVisible();
  });

  await test.step('un día cerrado y una franja extra aparecen como excepciones', async () => {
    await page.getByRole('button', { name: 'Agregar excepción' }).click();
    await pickDay(page, 'Día', 3);
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos la excepción.')).toBeVisible();
    await expect(page.getByText(/· Cerrado$/)).toBeVisible();

    await page.getByRole('button', { name: 'Agregar excepción' }).click();
    await page.getByRole('radio', { name: 'Franja extra' }).click();
    await pickDay(page, 'Día', 4);
    await page.getByLabel('Desde').fill('1000');
    await page.getByLabel('Hasta').fill('1200');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText(/· Franja extra de 10:00 a 12:00$/)).toBeVisible();
  });

  await test.step('una excepción se borra con confirmación', async () => {
    await page.getByRole('button', { name: /^Borrar la excepción del .*Cerrado$/ }).click();
    await page.getByRole('button', { name: 'Sí, borrar' }).click();
    await expect(page.getByText('Borramos la excepción.')).toBeVisible();
    await expect(page.getByText(/· Cerrado$/)).toBeHidden();
  });
});
