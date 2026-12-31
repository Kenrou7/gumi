import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAgain, signInAsNewUser, uniqueEmail } from './support/users';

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

test('en Perfil, la Zona de peligro va antes y cerrar sesión queda al final', async ({
  browser,
}) => {
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, uniqueEmail('orden-cuenta'), '/');
  await onboard(page, 'Orden Cuenta');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await expect(page.getByRole('heading', { name: 'Zona de peligro' })).toBeVisible();
  const inOrder = [
    page.getByRole('button', { name: 'Descargar mis datos' }),
    page.getByRole('button', { name: 'Desactivar mi cuenta' }),
    page.getByRole('button', { name: 'Eliminar mi cuenta' }),
    page.getByRole('button', { name: 'Cerrar sesión', exact: true }),
    page.getByRole('button', { name: 'Cerrar sesión en todos los dispositivos' }),
  ];
  const tops: number[] = [];
  for (const button of inOrder) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    tops.push(box?.y ?? 0);
  }
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
});

test('cerrar en todos desde un dispositivo saca al otro al volver a la app', async ({
  browser,
}) => {
  const email = uniqueEmail('sesiones-dos');
  const pageA = await (await browser.newContext()).newPage();
  await signInAsNewUser(pageA, email, '/');
  await onboard(pageA, 'Sesiones Dos');

  const pageB = await (await browser.newContext()).newPage();
  await signInAgain(pageB, email, '/');
  await expect(pageB.getByRole('tab', { name: 'Perfil' })).toBeVisible();

  await pageA.getByRole('tab', { name: 'Perfil' }).click();
  await pageA.getByRole('button', { name: 'Cerrar sesión en todos los dispositivos' }).click();
  await pageA.getByRole('button', { name: 'Sí, cerrar todas' }).click();
  await expect(pageA.getByRole('button', { name: 'Ingresar' })).toBeVisible();

  // B still holds a valid access token: only the server check on regaining focus notices.
  await expect(async () => {
    await pageB.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(pageB.getByRole('button', { name: 'Ingresar' })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
});
