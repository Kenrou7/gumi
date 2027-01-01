import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-link-${RUN_ID}`;

test('Cómo te encuentran junta el link (copiar), el QR y Explorar, y el link no se edita', async ({
  browser,
}) => {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await signInAsNewUser(page, uniqueEmail('link-qr'), '/');
  await onboard(page, 'Profe Link');
  await createBusiness(page, { name: `Link ${RUN_ID}`, slug: SLUG });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('el link, el QR y Explorar están a la vista en la misma sección', async () => {
    await expect(page.getByText(new RegExp(`/${SLUG}$`)).first()).toBeVisible();
    await expect(page.getByText('Código QR', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: /Código QR de/ })).toHaveCount(0);
    await expect(page.getByText('Aparecer en Explorar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Compartir link' })).toBeVisible();
  });

  await test.step('copiar deja el link en el portapapeles y avisa', async () => {
    await page.getByRole('button', { name: 'Copiar link' }).click();
    await expect(page.getByText('Copiamos el link.')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(new RegExp(`/${SLUG}$`));
  });

  await test.step('Ver QR lo abre grande en un modal que se cierra con la X', async () => {
    await page.getByRole('button', { name: 'Ver QR' }).click();
    await expect(page.getByRole('img', { name: /Código QR de/ })).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).last().click();
    await expect(page.getByRole('img', { name: /Código QR de/ })).toHaveCount(0);
  });

  await test.step('el lápiz de la sección solo cambia Explorar: el link no se edita', async () => {
    await page.getByRole('button', { name: 'Editar si aparecés en Explorar' }).click();
    await expect(page.getByRole('switch', { name: 'Aparecer en Explorar' })).toBeVisible();
    await expect(page.getByLabel('Tu link')).toHaveCount(0);
  });
});
