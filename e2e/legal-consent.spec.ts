import { expect, test, type Page } from '@playwright/test';

import { onboard } from './support/flows';
import { adminClient, signInAgain, signInAsNewUser, uniqueEmail, userIdOf } from './support/users';

/** One simple box: age, terms and the privacy policy (which holds the transfer abroad). */
const SIGN_UP_CONSENT =
  'Soy mayor de 18 años, acepto los Términos y condiciones y autorizo el uso de mis datos de acuerdo a la Política de privacidad.';
const UPDATE_CONSENT =
  'Soy mayor de 18 años, acepto la nueva versión de los Términos y condiciones y autorizo el uso de mis datos de acuerdo a la Política de privacidad.';

test('el registro no sigue sin tildar la casilla de los textos', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('casilla'), '/');
  await page.getByLabel('Nombre y apellido').fill('Alumna Alfarería');

  const consent = page.getByRole('checkbox', { name: SIGN_UP_CONSENT });
  await expect(consent).not.toBeChecked();
  await page.getByRole('button', { name: 'Tomar clases' }).click();
  await expect(page.getByText('Para seguir tenés que aceptar los textos.')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Perfil' })).toHaveCount(0);

  await consent.click();
  await page.getByRole('button', { name: 'Tomar clases' }).click();
  await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
});

test('quien aceptó una versión vieja vuelve a aceptar la nueva al entrar', async ({ page }) => {
  const email = uniqueEmail('version-vieja');
  await signInAsNewUser(page, email, '/');
  await onboard(page, 'Alumna Alfarería');

  // Moves the stored acceptances to a previous version, as if they were from before the update.
  const { error } = await adminClient()
    .from('legal_acceptance')
    .update({ version: '2026-12-08' })
    .eq('user_id', await userIdOf(email))
    .in('kind', ['terms', 'privacy']);
  expect(error).toBeNull();

  await signInAgain(page, email, '/');
  await expect(page.getByText('Actualizamos los textos')).toBeVisible();
  await page.getByRole('button', { name: 'Aceptar y seguir' }).click();
  await expect(page.getByText('Para seguir tenés que aceptar los textos.')).toBeVisible();

  await page.getByRole('checkbox', { name: UPDATE_CONSENT }).click();
  await page.getByRole('button', { name: 'Aceptar y seguir' }).click();
  await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
});

/** Signs up, then moves the acceptances back so the next sign-in asks for the new texts. */
async function signInWithOldAcceptance(page: Page, prefix: string, path = '/') {
  const email = uniqueEmail(prefix);
  await signInAsNewUser(page, email, '/');
  await onboard(page, 'Alumna Alfarería');
  const { error } = await adminClient()
    .from('legal_acceptance')
    .update({ version: '2026-12-08' })
    .eq('user_id', await userIdOf(email))
    .in('kind', ['terms', 'privacy']);
  expect(error).toBeNull();
  await signInAgain(page, email, path);
  await expect(page.getByText('Actualizamos los textos')).toBeVisible();
}

test('en una pantalla pública los textos nuevos se aceptan en un modal y se sigue ahí', async ({
  page,
}) => {
  await signInWithOldAcceptance(page, 'modal-publico', '/explorar');
  // La pantalla de abajo sigue montada con sus datos.
  const search = page.getByLabel('Buscar comercio');
  await search.fill('Barracas');

  await page.keyboard.press('Escape');
  await expect(page.getByText('Actualizamos los textos')).toBeVisible();

  await page.getByRole('checkbox', { name: UPDATE_CONSENT }).click();
  await page.getByRole('button', { name: 'Aceptar y seguir' }).click();
  await expect(page.getByText('Actualizamos los textos')).toHaveCount(0);
  await expect(page).toHaveURL(/\/explorar/);
  await expect(search).toHaveValue('Barracas');
});

test('sin aceptar los textos nuevos igual se descargan los datos', async ({ page }) => {
  await signInWithOldAcceptance(page, 'sin-aceptar-datos');
  await page.getByRole('link', { name: 'No estoy de acuerdo' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar mis datos' }).click();
  expect((await download).suggestedFilename()).toMatch(/^mis-datos-gumi-/);
});

test('sin aceptar los textos nuevos igual se elimina la cuenta', async ({ page }) => {
  await signInWithOldAcceptance(page, 'sin-aceptar-baja');
  await page.getByRole('link', { name: 'No estoy de acuerdo' }).click();

  await page.getByRole('button', { name: 'Eliminar mi cuenta' }).click();
  await page.getByLabel('Para confirmar, escribí ELIMINAR').fill('ELIMINAR');
  await page.getByRole('button', { name: 'Sí, eliminar mi cuenta' }).click();
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
});
