import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-packs-${RUN_ID}`;

test('packs: fila compacta, detalle, editar, desactivar y borrar desde el menú ⋮', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('profe'), '/');
  await onboard(page, 'Profe Packs');
  await createBusiness(page, { name: `Estudio Packs ${RUN_ID}`, slug: SLUG });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('un pack nuevo se agrega desde un modal y queda en una fila compacta', async () => {
    await page.getByRole('button', { name: 'Agregar pack' }).click();
    await page.getByLabel('Nombre del pack').fill('Promo Barracas');
    await page.getByLabel('Cantidad de clases').fill('4');
    await page.getByLabel('Precio total del pack (en pesos)').fill('110000');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos el pack.')).toBeVisible();
    await expect(page.getByText('4 clases · $ 110.000')).toBeVisible();
    // La fila no muestra el detalle: vencimiento ni "por clase".
    await expect(page.getByText(/Vence a los/)).toHaveCount(0);
  });

  await test.step('"Más detalles" abre el modal y "Editar" lo pasa a edición', async () => {
    await page.getByRole('button', { name: 'Más opciones de Promo Barracas' }).click();
    await page.getByRole('button', { name: 'Más detalles de Promo Barracas' }).click();
    await expect(page.getByText('Vence a los')).toBeVisible();
    await page.getByRole('button', { name: 'Editar Promo Barracas' }).click();
    await page.getByLabel('Nombre del pack').fill('Promo Alfarería');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Promo Alfarería')).toBeVisible();
  });

  await test.step('"Editar pack" del menú abre directo el formulario', async () => {
    await page.getByRole('button', { name: 'Más opciones de Promo Alfarería' }).click();
    await page.getByRole('button', { name: 'Editar Promo Alfarería' }).click();
    await page.getByLabel('Cantidad de clases').fill('8');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('8 clases · $ 110.000')).toBeVisible();
  });

  await test.step('desactivar y volver a activar', async () => {
    await page.getByRole('button', { name: 'Más opciones de Promo Alfarería' }).click();
    await page.getByRole('button', { name: 'Desactivar Promo Alfarería' }).click();
    await expect(page.getByText('Desactivado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Más opciones de Promo Alfarería' }).click();
    await page.getByRole('button', { name: 'Activar Promo Alfarería' }).click();
    await expect(page.getByText('Desactivado', { exact: true })).toHaveCount(0);
  });

  await test.step('un pack que nadie compró se borra, después de confirmar', async () => {
    await page.getByRole('button', { name: 'Más opciones de Promo Alfarería' }).click();
    await page.getByRole('button', { name: 'Borrar Promo Alfarería' }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Borramos el pack.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Más opciones de Promo Alfarería' })).toHaveCount(
      0,
    );
  });
});
