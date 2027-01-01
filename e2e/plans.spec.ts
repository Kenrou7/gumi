import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { adminClient, signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

/** Gives the shop `count` clients who received credits (the database counts them as active). */
async function addActiveClients(slug: string, count: number) {
  const admin = adminClient();
  const { data: business } = await admin
    .from('business')
    .select('id, owner_id')
    .eq('slug', slug)
    .single();
  if (!business) throw new Error('no business');
  for (let i = 0; i < count; i++) {
    const created = await admin.auth.admin.createUser({
      email: uniqueEmail(`cliente${i}`),
      email_confirm: true,
    });
    if (created.error) throw created.error;
    const userId = created.data.user.id;
    await admin
      .from('membership')
      .insert({ business_id: business.id, user_id: userId, full_name: `Cliente ${i}` });
    const { data: pack } = await admin
      .from('credit_pack')
      .insert({
        business_id: business.id,
        user_id: userId,
        quantity: 4,
        expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        created_by: business.owner_id,
      })
      .select('id')
      .single();
    await admin.from('credit_ledger').insert({
      business_id: business.id,
      user_id: userId,
      pack_id: pack?.id,
      delta: 4,
      reason: 'pack_load',
      created_by: business.owner_id,
    });
  }
}

/** The free plan's client limit, changed for a test so it does not need 30 accounts. */
async function setFreeLimit(max: number) {
  const { error } = await adminClient()
    .from('plan')
    .update({ max_active_members: max })
    .eq('code', 'free');
  expect(error).toBeNull();
}

test('prueba premium: se ofrece al crear el comercio, solo arranca si se acepta y se ve en el plan', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('prueba'), '/');
  await onboard(page, 'Profe Prueba');
  await createBusiness(page, {
    name: `Prueba ${RUN_ID}`,
    slug: `e2e-prueba-${RUN_ID}`,
    trial: 'start',
  });

  await test.step('la etiqueta del panel cuenta los días y Plan muestra el Intermedio', async () => {
    await expect(page.getByRole('link', { name: /Prueba premium · 14 días/ })).toBeVisible();
    await openBusinessSection(page, 'Datos del comercio');
    await expect(page.getByText(/Intermedio/).first()).toBeVisible();
    await expect(page.getByText(/te quedan 14 días/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Probar premium 14 días gratis' })).toHaveCount(
      0,
    );
  });

  await test.step('al vencer vuelve al plan Gratis y no se puede repetir', async () => {
    await page.getByRole('button', { name: /Adelantar el vencimiento/ }).click();
    await expect(page.getByText('Gratis', { exact: true }).last()).toBeVisible();
    await expect(page.getByText(/Intermedio/)).toHaveCount(0);
    await expect(page.getByText(/Hasta 30 clientes activos/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Probar premium 14 días gratis' })).toHaveCount(
      0,
    );
  });
});

test('sin aceptar la oferta el comercio sigue en Gratis y la prueba queda en Plan', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('sinprueba'), '/');
  await onboard(page, 'Profe Gratis');
  await createBusiness(page, { name: `Gratis ${RUN_ID}`, slug: `e2e-gratis-${RUN_ID}` });
  await expect(page.getByRole('link', { name: /Gratis · Probá premium/ })).toBeVisible();

  await openBusinessSection(page, 'Datos del comercio');
  await page.getByRole('button', { name: 'Probar premium 14 días gratis' }).click();
  await page.getByRole('button', { name: 'Ahora no' }).click();
  await expect(page.getByRole('button', { name: 'Probar premium 14 días gratis' })).toBeVisible();
});

test('aviso cerca del límite y cartel fijo al pasarlo', async ({ page }) => {
  const slug = `e2e-limite-${RUN_ID}`;
  await setFreeLimit(3);
  try {
    await signInAsNewUser(page, uniqueEmail('limite'), '/');
    await onboard(page, 'Profe Límite');
    await createBusiness(page, { name: `Límite ${RUN_ID}`, slug });
    await addActiveClients(slug, 1);
    await page.reload();

    await test.step('cerca del límite avisa cuántos clientes más caben y explica las consecuencias', async () => {
      await expect(page.getByText(/Solo podés tener 2 clientes más/)).toBeVisible();
      await page.getByRole('button', { name: '¿Qué pasa si no me uno?' }).click();
      await expect(page.getByText(/sale de Explorar y del mapa/)).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Probar premium 14 días gratis' }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
      await expect(page.getByText(/sale de Explorar y del mapa/)).toHaveCount(0);
    });

    await test.step('el aviso se puede cerrar y no vuelve enseguida', async () => {
      await page.getByRole('button', { name: 'Cerrar el aviso por ahora' }).click();
      await expect(page.getByText(/Solo podés tener/)).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole('link', { name: /Gratis · Probá premium/ })).toBeVisible();
      await expect(page.getByText(/Solo podés tener/)).toHaveCount(0);
    });

    await test.step('al pasar el límite, el cartel es fijo y lleva al plan', async () => {
      await addActiveClients(slug, 3);
      await page.reload();
      const notice = page.getByText(/Tu comercio no está exhibido/);
      await expect(notice).toBeVisible();
      await expect(page.getByRole('button', { name: 'Cerrar el aviso por ahora' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Ver plan' }).click();
      await expect(page.getByText(/Tu comercio no está exhibido/)).toBeVisible();
    });
  } finally {
    await setFreeLimit(30);
  }
});
