import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

/** Background of the page as the browser paints it: the variable `canvas` resolved per scheme. */
const canvasOf = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

test('la apariencia se elige en Ajustes, cambia los colores y se recuerda al recargar', async ({
  browser,
}) => {
  // The device says "light": "Según el sistema" must stay light until the person picks otherwise.
  const context = await browser.newContext({ colorScheme: 'light' });
  const page = await context.newPage();
  await signInAsNewUser(page, uniqueEmail('apariencia'), '/');
  await onboard(page, 'Persona Apariencia');
  await page.goto('/ajustes');

  const system = page
    .getByRole('radiogroup', { name: 'Apariencia' })
    .getByRole('radio', { name: 'Según el sistema' });
  await expect(system).toBeChecked();
  const lightCanvas = await canvasOf(page);

  await page.getByRole('radio', { name: 'Oscuro' }).click();
  await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  await expect.poll(() => canvasOf(page)).not.toBe(lightCanvas);

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  await expect.poll(() => canvasOf(page)).not.toBe(lightCanvas);

  await page.getByRole('radio', { name: 'Claro' }).click();
  await expect.poll(() => canvasOf(page)).toBe(lightCanvas);

  await context.close();
});

test('"Según el sistema" sigue al navegador sin tocar nada', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  await signInAsNewUser(page, uniqueEmail('sistema'), '/');
  await onboard(page, 'Persona Sistema');
  await page.goto('/ajustes');
  await expect(
    page
      .getByRole('radiogroup', { name: 'Apariencia' })
      .getByRole('radio', { name: 'Según el sistema' }),
  ).toBeChecked();
  const darkCanvas = await canvasOf(page);

  await page.getByRole('radio', { name: 'Claro' }).click();
  await expect.poll(() => canvasOf(page)).not.toBe(darkCanvas);

  await context.close();
});
