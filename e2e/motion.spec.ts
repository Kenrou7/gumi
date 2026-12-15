import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('las animaciones se eligen en Ajustes y se recuerdan al recargar', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await context.newPage();
  await signInAsNewUser(page, uniqueEmail('animaciones'), '/');
  await onboard(page, 'Persona Animaciones');
  await page.goto('/ajustes');

  const animations = page.getByRole('radiogroup', { name: 'Animaciones' });
  await expect(animations.getByRole('radio', { name: 'Según el sistema' })).toBeChecked();

  await animations.getByRole('radio', { name: 'Menos', exact: true }).click();
  await expect(animations.getByRole('radio', { name: 'Menos', exact: true })).toBeChecked();

  await page.reload();
  await expect(
    page
      .getByRole('radiogroup', { name: 'Animaciones' })
      .getByRole('radio', { name: 'Menos', exact: true }),
  ).toBeChecked();

  await context.close();
});
