import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('cerrar sesión en todos los dispositivos pide confirmación y saca a la persona', async ({
  browser,
}) => {
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, uniqueEmail('sesiones'), '/');
  await onboard(page, 'Sesiones Alumna');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await page.getByRole('button', { name: 'Cerrar sesión en todos los dispositivos' }).click();
  await page.getByRole('button', { name: 'No, quedarme' }).click();
  await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();

  await page.getByRole('button', { name: 'Cerrar sesión en todos los dispositivos' }).click();
  await page.getByRole('button', { name: 'Sí, cerrar todas' }).click();
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
});
