import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { latestCode } from './support/mail';
import { adminClient, signInAsNewUser, uniqueEmail, userIdOf } from './support/users';

// Ventana de Auth entre dos códigos a la misma cuenta (`max_frequency` 1s) más un margen.
const AUTH_RESEND_WINDOW_MS = 1500;

// Botón de baja (Disp. 954/2025): sin sesión, desde la portada, con mail + código.
test(
  'el botón de baja elimina la cuenta sin ingresar antes y muestra el número de trámite',
  {
    tag: '@smoke',
  },
  async ({ browser }) => {
    const email = uniqueEmail('baja-publica');
    let userId = '';
    let signedUpAt = 0;

    await test.step('existe una alumna con su cuenta', async () => {
      const page = await (await browser.newContext()).newPage();
      await signInAsNewUser(page, email, '/');
      await onboard(page, 'Alumna Baja Pública');
      userId = await userIdOf(email);
      signedUpAt = Date.now();
      await page.context().close();
    });

    const page = await (await browser.newContext()).newPage();

    await test.step('desde la portada, sin sesión, se llega en un toque', async () => {
      await page.goto('/');
      await page.getByRole('link', { name: 'Botón de baja' }).click();
      await expect(page).toHaveURL(/\/baja$/);
    });

    await test.step('un mail sin cuenta recibe la misma respuesta', async () => {
      await page.getByLabel('Email de tu cuenta').fill(uniqueEmail('nadie'));
      await page.getByRole('button', { name: 'Enviarme el código' }).click();
      await expect(page.getByText(/Si hay una cuenta con/)).toBeVisible();
      await page.getByRole('button', { name: 'Cambiar email' }).click();
    });

    await test.step('con el mail y el código, elimina la cuenta', async () => {
      // Auth no manda otro código a la misma cuenta antes de 1 s del anterior (el del alta) y la
      // pantalla lo calla a propósito: en una máquina rápida el pedido caía adentro de esa
      // ventana y el mail nunca salía.
      await expect.poll(() => Date.now() - signedUpAt).toBeGreaterThan(AUTH_RESEND_WINDOW_MS);
      await page.getByLabel('Email de tu cuenta').fill(email);
      await page.getByRole('button', { name: 'Enviarme el código' }).click();
      await expect(page.getByText(/Si hay una cuenta con/)).toBeVisible();
      await page.getByLabel('Código').fill(await latestCode(email));
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByText(`Vas a eliminar la cuenta ${email}.`)).toBeVisible();
      await page.getByRole('button', { name: 'Sí, eliminar mi cuenta' }).click();
      await expect(page.getByText(/^B-\d{6,}$/)).toBeVisible();
      await expect(
        page.getByText(/Eliminamos tu cuenta\. Número de trámite: B-\d{6,}/),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/baja$/);
    });

    await test.step('la cuenta ya no existe', async () => {
      const admin = adminClient();
      const { data } = await admin.auth.admin.getUserById(userId);
      expect(data.user).toBeNull();
      const profile = await admin.from('profile').select('user_id').eq('user_id', userId);
      expect(profile.data).toEqual([]);
    });
  },
);

test('el botón de arrepentimiento está en el ingreso y lleva al mismo flujo', async ({ page }) => {
  await page.goto('/ingresar');
  await page.getByRole('link', { name: 'Botón de arrepentimiento' }).click();
  await expect(page).toHaveURL(/\/arrepentimiento$/);
  await expect(page.getByText(/no hay pagos que devolver/)).toBeVisible();
  await expect(page.getByLabel('Email de tu cuenta')).toBeVisible();
});
