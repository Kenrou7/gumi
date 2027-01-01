import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';

test('Ajustes ofrece activar los avisos en este dispositivo, apagados al empezar', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    // Headless Chromium reports the permission as denied, which Ajustes shows as "blocked".
    permissions: ['notifications'],
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { get: () => 'default' });
  });
  await signInAsNewUser(page, uniqueEmail('push-ajustes'), '/');
  await onboard(page, 'Persona Push');
  await page.goto('/ajustes');

  await expect(page.getByRole('heading', { name: 'Avisos en este dispositivo' })).toBeVisible();
  // Never asks for the permission on its own: the switch starts off.
  await expect(
    page.getByRole('switch', { name: 'Recibir avisos en este dispositivo' }),
  ).not.toBeChecked();
});

for (const [answer, message] of [
  ['denied', 'El navegador no nos dejó mandarte avisos.'],
  ['default', 'No se abrió el pedido de permiso, o quedó sin responder.'],
] as const) {
  test(`si el permiso queda en "${answer}", Ajustes lo dice y explica cómo arreglarlo`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
    const page = await context.newPage();
    await page.addInitScript((result) => {
      Object.defineProperty(Notification, 'permission', { get: () => 'default' });
      Notification.requestPermission = () => Promise.resolve(result);
    }, answer);
    await signInAsNewUser(page, uniqueEmail(`push-${answer}`), '/');
    await onboard(page, 'Persona Push Permiso');
    await page.goto('/ajustes');

    const toggle = page.getByRole('switch', { name: 'Recibir avisos en este dispositivo' });
    await toggle.click();

    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText(/candado junto a la dirección/)).toBeVisible();
    await expect(toggle).not.toBeChecked();
  });
}

test('iPhone en el navegador: explica cómo instalar Gumi en vez de ofrecer un botón que no anda', async ({
  browser,
}) => {
  const context = await browser.newContext({
    userAgent: IPHONE_UA,
    viewport: { width: 360, height: 740 },
  });
  const page = await context.newPage();
  await signInAsNewUser(page, uniqueEmail('push-iphone'), '/');
  await onboard(page, 'Persona Push iOS');
  await page.goto('/ajustes');

  await expect(
    page.getByText(/funcionan solo si agregás Gumi a la pantalla de inicio/),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cómo instalar Gumi' })).toBeVisible();
  await expect(
    page.getByRole('switch', { name: 'Recibir avisos en este dispositivo' }),
  ).toHaveCount(0);
});
