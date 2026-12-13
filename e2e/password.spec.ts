import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54324';
const PASSWORD = `clave-${Math.random().toString(36).slice(2, 10)}-9`;

/** The 6-digit code of the newest mail Mailpit holds for `email`. */
async function latestCode(email: string): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(async () => {
      const list = await fetch(
        `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const { messages } = (await list.json()) as { messages: { ID: string }[] };
      if (messages.length === 0) return false;
      const mail = await fetch(`${MAILPIT}/api/v1/message/${messages[0]?.ID}`);
      const { Text } = (await mail.json()) as { Text: string };
      code = /\b(\d{6})\b/.exec(Text)?.[1];
      return code !== undefined;
    })
    .toBe(true);
  return code as string;
}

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
