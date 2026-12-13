import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('Descargar mis datos baja un JSON con el perfil propio', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('datos'), '/');
  await onboard(page, 'Alumna Datos');
  await page.getByRole('tab', { name: 'Perfil' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar mis datos' }).click();
  const file = await download;

  expect(file.suggestedFilename()).toMatch(/^mis-datos-gumi-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(await readFile((await file.path()) ?? '', 'utf8'));
  expect(data.profile.full_name).toBe('Alumna Datos');
  expect(data.legal_acceptances.length).toBeGreaterThan(0);
});
