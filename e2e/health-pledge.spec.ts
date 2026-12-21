import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';

import { SESSION_STORAGE_KEY, SUPABASE_SECRET_KEY, SUPABASE_URL } from './support/env';
import { confirmHealthPledge, onboard } from './support/flows';
import { signInAgain, signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const PLEDGE = /datos de salud de mis clientes/;

async function openCreateBusiness(page: import('@playwright/test').Page, slug: string) {
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Crear mi comercio' }).click();
  await page.getByLabel('Nombre del comercio').fill(`Alfarería ${slug}`);
  await page.getByLabel('Tu link').fill(slug);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
}

test('crear un comercio pide confirmar que no se cargan datos de salud', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('salud'), '/');
  await onboard(page, 'Profe Alfarería');
  await openCreateBusiness(page, `e2e-salud-${RUN_ID}`);

  await page.getByRole('button', { name: 'Crear comercio' }).click();
  await expect(page.getByText('Para crear tu comercio tenés que confirmarlo.')).toBeVisible();
  await expect(page.getByRole('tab', { name: /^Mi comercio/ })).toHaveCount(0);

  await confirmHealthPledge(page);
  await page.getByRole('button', { name: 'Crear comercio' }).click();
  await expect(page.getByRole('tab', { name: /^Mi comercio/ })).toBeVisible();
});

test('un comercio que todavía no confirmó vuelve a aceptar los textos y el compromiso', async ({
  page,
}) => {
  const email = uniqueEmail('salud-vieja');
  await signInAsNewUser(page, email, '/');
  await onboard(page, 'Profe Alfarería');
  await openCreateBusiness(page, `e2e-salud-old-${RUN_ID}`);
  await confirmHealthPledge(page);
  await page.getByRole('button', { name: 'Crear comercio' }).click();
  await expect(page.getByRole('tab', { name: /^Mi comercio/ })).toBeVisible();

  // An owner from before the pledge existed: the admin client removes the recorded acceptance.
  const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    SESSION_STORAGE_KEY,
  );
  const userId = (JSON.parse(stored ?? '{}') as { user?: { id?: string } }).user?.id ?? '';
  expect(userId).not.toBe('');
  const { error } = await admin
    .from('legal_acceptance')
    .delete()
    .eq('user_id', userId)
    .eq('kind', 'health_data_pledge');
  expect(error).toBeNull();

  await signInAgain(page, email, '/');
  await expect(page.getByText('Actualizamos los textos')).toBeVisible();
  await expect(page.getByLabel('Nombre y apellido')).toHaveCount(0);

  await page.getByRole('button', { name: 'Aceptar y seguir' }).click();
  await expect(page.getByText('Para seguir tenés que confirmarlo.')).toBeVisible();

  await page.getByRole('checkbox', { name: /Leí y acepto la nueva versión/ }).click();
  await page.getByRole('checkbox', { name: PLEDGE }).click();
  await page.getByRole('button', { name: 'Aceptar y seguir' }).click();
  await expect(page.getByRole('tab', { name: /^Mi comercio/ })).toBeVisible();
});
