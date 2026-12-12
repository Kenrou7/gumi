import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('guardar teléfono y mail de contacto en Perfil', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, uniqueEmail('contacto'), '/');
  await onboard(page, 'Contacto Alumna');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await test.step('un teléfono inválido se marca y no se guarda', async () => {
    await page.getByLabel('Teléfono').fill('123');
    await page.getByRole('button', { name: 'Guardar contacto' }).click();
    await expect(page.getByText(/Revisá el número/)).toBeVisible();
  });

  await test.step('un teléfono válido se guarda con formato +54 9', async () => {
    await page.getByLabel('Teléfono').fill('011 15 5555-1234');
    await page.getByLabel('Mail de contacto').fill('Contacto@Correo.com');
    await page.getByRole('button', { name: 'Guardar contacto' }).click();
    await expect(page.getByText('Guardamos tus datos de contacto.').first()).toBeVisible();
    await expect(page.getByLabel('Teléfono')).toHaveValue('+54 9 11 5555-1234');
    await expect(page.getByLabel('Mail de contacto')).toHaveValue('contacto@correo.com');
  });
});
