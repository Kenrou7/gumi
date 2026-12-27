import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('un link con guiones de más avisa y pide confirmar la sugerencia', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('link'), '/');
  await onboard(page, 'Profe Alfarería');
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Crear mi comercio' }).click();
  await page.getByLabel('Nombre del comercio').fill('Alfarería Barracas');

  const link = page.getByLabel('Tu link');
  await link.fill(`e2e-${RUN_ID}----chau`);
  await link.blur();
  // The error shows, and the typed text stays as it was.
  await expect(page.getByText(/Tu link tiene un formato inválido/)).toBeVisible();
  await expect(link).toHaveValue(`e2e-${RUN_ID}----chau`);

  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText(/¿Estás de acuerdo\?/)).toBeVisible();
  await page.getByRole('button', { name: `Sí, usar e2e-${RUN_ID}-chau` }).click();
  // Agreeing also moves on to the next step.
  await expect(page.getByText(/Paso 2 de 3/)).toBeVisible();
});
