import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('guardar el teléfono en Perfil; el mail de contacto es el de ingreso', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  const email = uniqueEmail('contacto');
  await signInAsNewUser(page, email, '/');
  await onboard(page, 'Contacto Alumna');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await test.step('no hay un segundo mail: se ve el de ingreso', async () => {
    await expect(page.getByLabel('Mail de contacto')).toHaveCount(0);
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByLabel('Usar otros datos de contacto como profe')).toHaveCount(0);
  });

  await test.step('los datos se ven fijos, sin campos, hasta tocar el lápiz', async () => {
    await expect(page.getByLabel('Teléfono', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Editar teléfono' }).click();
    await expect(page.getByLabel('Teléfono', { exact: true })).toBeVisible();
  });

  await test.step('un teléfono inválido se marca dentro del modal y no se guarda', async () => {
    await page.getByLabel('Teléfono', { exact: true }).fill('123');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText(/Revisá el número/)).toBeVisible();
    await expect(page.getByLabel('Teléfono', { exact: true })).toBeVisible();
  });

  await test.step('un teléfono válido se guarda con formato +54 9', async () => {
    await page.getByLabel('Teléfono', { exact: true }).fill('011 15 5555-1234');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos tus datos de contacto.').first()).toBeVisible();
    await expect(page.getByLabel('Teléfono', { exact: true })).toHaveCount(0);
    await expect(page.getByText('+54 9 11 5555-1234')).toBeVisible();
  });

  await test.step('lo cargado se edita con el lápiz; Cancelar descarta', async () => {
    await page.getByRole('button', { name: 'Editar teléfono' }).click();
    await page.getByLabel('Teléfono', { exact: true }).fill('999');
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByText('+54 9 11 5555-1234')).toBeVisible();
    await expect(page.getByLabel('Teléfono', { exact: true })).toHaveCount(0);
  });
});
