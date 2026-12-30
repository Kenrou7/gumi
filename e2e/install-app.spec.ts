import { expect, test, type Page } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';

/** Chrome's install event, simulated: it counts how many times the browser dialog was opened. */
async function fireInstallPrompt(page: Page) {
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt');
    Object.assign(event, {
      prompt: () => {
        (window as unknown as { __installPrompts: number }).__installPrompts += 1;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    (window as unknown as { __installPrompts: number }).__installPrompts = 0;
    window.dispatchEvent(event);
  });
}

async function signIn(page: Page, label: string) {
  await signInAsNewUser(page, uniqueEmail(label), '/');
  await onboard(page, 'Persona Instalar');
}

test('Android: el aviso de la agenda abre la instalación del navegador y se cierra para siempre', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  await signIn(page, 'instalar-android');
  await page.goto('/alumno');
  await fireInstallPrompt(page);

  const banner = page.getByText('Instalá Gumi en tu celular.');
  await expect(banner).toBeVisible();

  await page.getByRole('button', { name: 'Instalar', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __installPrompts: number }).__installPrompts),
    )
    .toBe(1);

  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await fireInstallPrompt(page);
  // The option in Perfil still works, so the event arrived and only the banner stays closed.
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await expect(page.getByRole('button', { name: 'Instalar Gumi' })).toBeVisible();
  await page.getByRole('tab', { name: 'Agenda' }).click();
  await expect(banner).toBeHidden();
  await context.close();
});

test('Perfil ofrece Instalar Gumi y desaparece al instalarse, sin recargar', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  await signIn(page, 'instalar-perfil');
  await page.goto('/perfil');
  await fireInstallPrompt(page);

  const option = page.getByRole('button', { name: 'Instalar Gumi' });
  await expect(option).toBeVisible();
  await option.click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __installPrompts: number }).__installPrompts),
    )
    .toBe(1);

  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(option).toBeHidden();
  await context.close();
});

test('iPhone: se ven los pasos; un navegador sin soporte explica dónde abrir Gumi', async ({
  browser,
}) => {
  const iphone = await browser.newContext({
    viewport: { width: 360, height: 740 },
    userAgent: IPHONE_UA,
  });
  const page = await iphone.newPage();
  await signIn(page, 'instalar-iphone');
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Instalar Gumi' }).click();
  await expect(page.getByText('Elegí «Agregar a inicio».')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Instalar Gumi' })).toBeVisible();
  await expect(page.getByText('3. Tocá «Agregar».')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  await expect(page.getByText('Elegí «Agregar a inicio».')).toBeHidden();
  await iphone.close();

  const other = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const plain = await other.newPage();
  await signIn(plain, 'instalar-sin-soporte');
  await plain.goto('/perfil');
  await plain.getByRole('button', { name: 'Instalar Gumi' }).click();
  await expect(plain.getByText(/Abrí gumi\.ar en Chrome/)).toBeVisible();
  await other.close();
});

test('con la app instalada no aparece ni la opción ni el aviso', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const page = await context.newPage();
  // display-mode: standalone, as when it runs from the home screen.
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query.includes('display-mode: standalone')
        ? ({
            matches: true,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          } as unknown as MediaQueryList)
        : original(query);
  });
  await signIn(page, 'instalar-instalada');
  await page.goto('/perfil');
  await fireInstallPrompt(page);
  await expect(page.getByRole('button', { name: 'Cerrar sesión' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Instalar Gumi' })).toBeHidden();
  await context.close();
});
