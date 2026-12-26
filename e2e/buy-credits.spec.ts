import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection, savePaymentInfo } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-comprar-${RUN_ID}`;
const NAME = `Comprar ${RUN_ID}`;

test('comprar créditos sin reservar: el alumno paga, el profe confirma y el saldo sube (con créditos también)', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (
    await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] })
  ).newPage();

  await test.step('profe: comercio con precio de clase y datos de cobro', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe'), '/');
    await onboard(teacher, 'Profe Comprar');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await openBusinessSection(teacher, 'Datos del comercio');
    await teacher.getByLabel(/^Precio por \S+ suelt[oa] \(en pesos\)$/).fill('30000');
    await teacher.getByRole('button', { name: /^Guardar precio de/ }).click();
    await expect(teacher.getByText(/^Guardamos el precio de/)).toBeVisible();
    await teacher.getByRole('button', { name: 'Agregar pack' }).click();
    await teacher.getByLabel(/^Cantidad de \S+$/).fill('4');
    await teacher.getByLabel('Precio total del pack (en pesos)').fill('110000');
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByText('Guardamos el pack.')).toBeVisible();
    await savePaymentInfo(teacher, 'gumi.comprar', 'Profe Comprar');
  });

  await test.step('alumna: sin créditos compra una clase y ve cómo pagar', async () => {
    await signInAsNewUser(student, uniqueEmail('alumna'), '/');
    await onboard(student, 'Ana Comprar');
    await student.goto(`/${SLUG}`);
    // Buying lives in the price list: the row's ⋮ menu opens its details and "Comprar".
    await student.getByRole('button', { name: /^Más opciones de \S+ suelt[oa]$/ }).click();
    await student.getByRole('button', { name: 'Comprar', exact: true }).click();
    // Each pack says how many classes it includes and how much it saves per class.
    await expect(student.getByText('$ 110.000 · 4 clases')).toBeVisible();
    await expect(
      student.getByText('$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)'),
    ).toBeVisible();
    await student.getByRole('radio', { name: /^1 clase/ }).click();
    await expect(student.getByLabel('Total a pagar: $ 30.000')).toBeVisible();
    await student.getByRole('button', { name: 'Confirmar y ver cómo pagar' }).click();
    await expect(student.getByLabel('Total a transferir: $ 30.000')).toBeVisible();
    await expect(student.getByText('gumi.comprar')).toBeVisible();
    await student.getByRole('button', { name: 'Copiar alias' }).click();
    await expect(student.getByText('Copiamos el alias.')).toBeVisible();
    expect(await student.evaluate(() => navigator.clipboard.readText())).toBe('gumi.comprar');
    await student.getByRole('button', { name: 'Volver', exact: true }).click();
    // While pending she sees it and can't buy twice.
    await expect(student.getByText(/Compra pendiente: .* · 1 clase/)).toBeVisible();
    await student.getByRole('button', { name: /^Más opciones de \S+ suelt[oa]$/ }).click();
    await expect(student.getByRole('button', { name: 'Comprar', exact: true })).toHaveCount(0);
    await student.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  });

  await test.step('profe: la compra aparece sin clases y la confirma', async () => {
    await openBusinessSection(teacher, 'Solicitudes');
    await expect(teacher.getByText(/Esperando pago: \$ 30\.000/)).toBeVisible();
    await expect(teacher.getByText(/compra de créditos, sin clases reservadas/)).toBeVisible();
    await teacher.getByRole('button', { name: 'Confirmar pago' }).click();
    await expect(teacher.getByText('Confirmamos el pago de Ana Comprar.')).toBeVisible();
  });

  await test.step('alumna: ya tiene 1 crédito y vuelve a comprar desde Mis comercios', async () => {
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Tus créditos: 1')).toBeVisible();
    await student.goto('/');
    await student.getByRole('tab', { name: 'Comercios' }).click();
    await student.getByRole('radio', { name: 'Mis comercios' }).click();
    await student.getByLabel('Buscar comercio').fill(RUN_ID);
    await student.getByRole('link', { name: 'Comprar', exact: true }).click();
    await expect(student.getByText(/Ahora tenés 1 crédito/)).toBeVisible();
    await student.getByRole('radio', { name: /^1 clase/ }).click();
    await student.getByRole('button', { name: 'Confirmar y ver cómo pagar' }).click();
    await expect(student.getByLabel('Total a transferir: $ 30.000')).toBeVisible();
  });

  await test.step('profe: confirma y el saldo sube a 2', async () => {
    await teacher.reload();
    await openBusinessSection(teacher, 'Solicitudes');
    await teacher.getByRole('button', { name: 'Confirmar pago' }).click();
    await expect(teacher.getByText('Confirmamos el pago de Ana Comprar.')).toBeVisible();
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Tus créditos: 2')).toBeVisible();
  });
});
