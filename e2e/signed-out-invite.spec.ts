import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAgain, signInAsNewUser, uniqueEmail } from './support/users';

const INVITE = 'Abrí tu comercio gratis';

test('sin sesión, la portada invita a abrir un comercio y al ingresar sigue a crearlo', async ({
  browser,
}) => {
  const email = uniqueEmail('invita');
  const first = await browser.newPage();
  await signInAsNewUser(first, email, '/');
  await onboard(first, 'Alumna Alfarería');
  await first.close();

  const page = await browser.newPage();
  await page.goto('/');
  await page.getByRole('link', { name: INVITE }).click();
  await expect(page).toHaveURL(/\/ingresar$/);

  // Signing in (a session shows up, same as after the code) resumes the "dar clases" intent.
  await signInAgain(page, email, '/ingresar');
  await expect(page).toHaveURL(/\/comercio\/nuevo$/);
  await expect(page.getByLabel('Nombre del comercio')).toBeVisible();
  await page.close();
});

test('sin sesión, Explorar también invita, y se puede cerrar', async ({ page }) => {
  await page.goto('/explorar');
  await expect(page.getByRole('link', { name: INVITE })).toBeVisible();
  await page.getByRole('button', { name: 'No mostrar más' }).click();
  await expect(page.getByRole('link', { name: INVITE })).toHaveCount(0);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  await expect(page.getByRole('link', { name: INVITE })).toHaveCount(0);
});
