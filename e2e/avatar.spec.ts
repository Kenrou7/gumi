import { expect, test } from '@playwright/test';

import { chooseImage, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

// A 2x1 PNG: not square on purpose, so the center crop has something to do.
const PNG_2X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEklEQVR4nGP8z8Dwn4GBgYEBAA0DAgD4rYpJAAAAAElFTkSuQmCC',
  'base64',
);
const FILE = { name: 'foto.png', mimeType: 'image/png', buffer: PNG_2X1 };
const EMPTY = 'Subir foto';
const PHOTO = 'Tu foto de perfil, tocá para cambiarla';
const SAVED = { label: PHOTO, toast: 'Guardamos tu foto.' };

test('subir, cambiar y quitar la foto de perfil', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, uniqueEmail('foto'), '/');
  await onboard(page, 'Foto Alumna');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await test.step('sin foto, tocar el lugar vacío abre directamente el selector', async () => {
    await chooseImage(
      page,
      () => page.getByRole('button', { name: EMPTY, exact: true }).click(),
      FILE,
      SAVED,
    );
  });

  await test.step('tocar la foto la abre en grande con Cambiar y Quitar', async () => {
    await page.getByRole('button', { name: PHOTO, exact: true }).click();
    await expect(page.getByRole('dialog').locator('img[src*="/avatars/"]')).toBeVisible();
    await chooseImage(
      page,
      () => page.getByRole('button', { name: 'Cambiar foto' }).click(),
      FILE,
      SAVED,
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('quitarla pide confirmación y vuelve a las iniciales', async () => {
    await page.getByRole('button', { name: PHOTO, exact: true }).click();
    await page.getByRole('button', { name: 'Quitar foto' }).click();
    await page.getByRole('button', { name: 'No, dejarla' }).click();
    await expect(page.getByRole('button', { name: 'Quitar foto' })).toBeVisible();

    await page.getByRole('button', { name: 'Quitar foto' }).click();
    await page.getByRole('button', { name: 'Sí, quitar' }).click();
    await expect(page.getByText('Quitamos tu foto.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: EMPTY, exact: true })).toBeVisible();
  });
});
