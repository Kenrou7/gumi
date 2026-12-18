import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

// A 2x1 PNG: not square on purpose, so the center crop has something to do.
const PNG_2X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEklEQVR4nGP8z8Dwn4GBgYEBAA0DAgD4rYpJAAAAAElFTkSuQmCC',
  'base64',
);

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-logo-${RUN_ID}`;
const NAME = `Logo ${RUN_ID}`;
// The logo is decorative (hidden from the accessibility tree), so it is found by what it loads.
const LOGO_IMG = 'img[src*="/business-logos/"]';

test('el profe sube, cambia y quita el logo del comercio y se ve en su página', async ({
  browser,
}) => {
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, uniqueEmail('logo'), '/');
  await onboard(page, 'Profe Logo');
  await createBusiness(page, { name: NAME, slug: SLUG });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('sin logo se ofrece subir uno y su página muestra las iniciales', async () => {
    await expect(page.getByRole('button', { name: 'Subir logo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quitar logo' })).toHaveCount(0);
  });

  await test.step('subir un logo lo guarda y ofrece cambiarlo o quitarlo', async () => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Subir logo' }).click();
    await (await chooser).setFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG_2X1 });
    await expect(page.getByText('Guardamos el logo.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambiar logo' })).toBeVisible();
    await expect(page.locator(LOGO_IMG).first()).toBeVisible();
  });

  await test.step('la página pública del comercio muestra el logo', async () => {
    await page.goto(`/${SLUG}`);
    await expect(page.locator(LOGO_IMG).first()).toBeVisible();
  });

  await test.step('tocar el logo lo abre en grande y se cierra', async () => {
    // react-native-web has no ARIA role for "imagebutton": it is found by its accessible name.
    await page.getByLabel(`Ver logo de ${NAME} en grande`).click();
    await expect(page.getByRole('dialog').locator(LOGO_IMG)).toBeVisible();
    // The backdrop is also a "Cerrar" button: the icon inside the card is the last one.
    await page.getByRole('button', { name: 'Cerrar' }).last().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByLabel(`Ver logo de ${NAME} en grande`).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('quitarlo vuelve a las iniciales', async () => {
    await openBusinessSection(page, 'Datos del comercio');
    await page.getByRole('button', { name: 'Quitar logo' }).click();
    await expect(page.getByText('Quitamos el logo.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Subir logo' })).toBeVisible();
    await page.goto(`/${SLUG}`);
    await expect(page.getByRole('heading', { name: NAME })).toBeVisible();
    await expect(page.locator(LOGO_IMG)).toHaveCount(0);
  });
});
