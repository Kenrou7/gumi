import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { latestCode } from './support/mail';
import { signInAsNewUser, uniqueEmail } from './support/users';

const PASSWORD = `clave-${Math.random().toString(36).slice(2, 10)}-9`;

test('crear una contraseña con código por mail y entrar con ella', async ({ browser }) => {
  const email = uniqueEmail('clave');
  const page = await (await browser.newContext()).newPage();

  await test.step('en Perfil > Seguridad crea la contraseña confirmando con el código', async () => {
    await signInAsNewUser(page, email, '/');
    await onboard(page, 'Clave Alumna');
    await page.getByRole('tab', { name: 'Perfil' }).click();
    await page.getByRole('button', { name: 'Crear contraseña' }).click();
    await page.getByLabel('Código').fill(await latestCode(email));
    await page.getByLabel('Contraseña nueva').fill(PASSWORD);
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText('Listo, guardamos tu contraseña.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambiar contraseña' })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
  });

  await test.step('en Ingresar entra con la contraseña; una incorrecta no dice nada del mail', async () => {
    // No goto: the init script that seeds the session would sign the user in again on reload.
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await page.getByRole('button', { name: 'Entrar con contraseña' }).click();
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta-123');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('El mail o la contraseña no son correctos.')).toBeVisible();

    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
  });
});
