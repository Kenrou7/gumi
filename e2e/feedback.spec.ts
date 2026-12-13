import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('Reportar un problema muestra qué se envía y confirma el envío', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('reporte'), '/');
  await onboard(page, 'Alumna Reporte');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  await page.getByRole('button', { name: 'Reportar un problema o sugerir algo' }).click();
  await expect(page.getByText('Con tu mensaje enviamos:')).toBeVisible();

  // Caso borde: sin texto no se envía.
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('Contanos qué pasó o qué te gustaría.')).toBeVisible();

  await page.getByRole('radio', { name: 'Sugerencia' }).click();
  await page
    .getByRole('textbox', { name: 'Qué te gustaría' })
    .fill('Estaría bueno ver el mes entero');
  await page.getByRole('checkbox', { name: 'Pueden contactarme por mail' }).click();
  await page.getByRole('button', { name: 'Enviar' }).click();

  await expect(page.getByText('¡Gracias! Lo vamos a leer.')).toBeVisible();
});
