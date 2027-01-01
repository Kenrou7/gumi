import { expect, test } from '@playwright/test';

import {
  confirmHealthPledge,
  createBusiness,
  fillOnboarding,
  onboard,
  skipTrialOffer,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const INVITE = 'Abrí tu comercio gratis';

test('quien viene a dar clases termina en crear su comercio, sin la tarjeta después', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('dar'), '/');
  await fillOnboarding(page, 'Profe Alfarería');
  await page.getByRole('button', { name: 'Dar clases' }).click();

  await test.step('cae directo en el formulario de crear comercio', async () => {
    await expect(page).toHaveURL(/\/comercio\/nuevo$/);
    await expect(page.getByLabel('Nombre del comercio')).toBeVisible();
  });

  await test.step('con comercio propio, Comercios ya no invita a abrir uno', async () => {
    await page.getByLabel('Nombre del comercio').fill(`Alfarería ${RUN_ID}`);
    await page.getByLabel('Tu link').fill(`e2e-dar-${RUN_ID}`);
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await confirmHealthPledge(page);
    await page.getByRole('button', { name: 'Crear comercio' }).click();
    await skipTrialOffer(page);
    await expect(page.getByRole('tab', { name: /^Mi comercio/ })).toBeVisible();
    await page.getByRole('tab', { name: 'Comercios' }).click();
    await expect(page.getByLabel('Buscar comercio')).toBeVisible();
    await expect(page.getByRole('link', { name: INVITE })).toHaveCount(0);
  });
});

test('quien elige "Ahora no" en crear comercio sigue como alumna', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('ahora'), '/');
  await fillOnboarding(page, 'Profe Indecisa');
  await page.getByRole('button', { name: 'Dar clases' }).click();
  await expect(page.getByLabel('Nombre del comercio')).toBeVisible();
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
});

test('quien viene a tomar clases sigue como siempre y puede cerrar la tarjeta para siempre', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('tomar'), '/');
  await onboard(page, 'Alumna Alfarería');
  await expect(page).not.toHaveURL(/comercio\/nuevo/);

  await test.step('Comercios muestra la invitación, que lleva a crear el comercio', async () => {
    await page.getByRole('tab', { name: 'Comercios' }).click();
    await page.getByRole('link', { name: INVITE }).click();
    await expect(page.getByLabel('Nombre del comercio')).toBeVisible();
    await page.getByRole('button', { name: 'Ahora no' }).click();
  });

  await test.step('al cerrarla no vuelve, ni después de recargar', async () => {
    await expect(page.getByRole('link', { name: INVITE })).toBeVisible();
    await page.getByRole('button', { name: 'No mostrar más' }).click();
    await expect(page.getByRole('link', { name: INVITE })).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel('Buscar comercio')).toBeVisible();
    await expect(page.getByRole('link', { name: INVITE })).toHaveCount(0);
  });
});
