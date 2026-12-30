import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-servicios-${RUN_ID}`;

test('servicios: alta, detalle, edición, desactivar, borrar y reglas de horarios', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('profe'), '/');
  await onboard(page, 'Profe Servicios');
  await createBusiness(page, {
    name: `Estudio Servicios ${RUN_ID}`,
    slug: SLUG,
    bookingMode: 'free',
  });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('un servicio nuevo se agrega desde un modal y queda en una fila compacta', async () => {
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await page.getByLabel('Nombre del servicio').fill('Alfarería inicial');
    await page.getByLabel('Duración: horas').fill('1');
    await page.getByLabel('Duración: minutos').fill('30');
    await page.getByLabel('Precio (en pesos)').fill('55000');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos el servicio.')).toBeVisible();
    await expect(page.getByText('1 h 30 min · $ 55.000')).toBeVisible();
  });

  await test.step('el formulario muestra los errores y no guarda un nombre repetido', async () => {
    await page.getByRole('button', { name: 'Agregar servicio' }).click();
    await page.getByLabel('Duración: horas').fill('0');
    await page.getByLabel('Duración: minutos').fill('37');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Poné el nombre del servicio.')).toBeVisible();
    await expect(page.getByText(/La duración va de 5 a 480 minutos/)).toBeVisible();
    await page.getByLabel('Nombre del servicio').fill('alfarería inicial');
    await page.getByLabel('Duración: horas').fill('1');
    await page.getByLabel('Duración: minutos').fill('0');
    await page.getByLabel('Precio (en pesos)').fill('1000');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Ya tenés un servicio con ese nombre.')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
  });

  await test.step('"Más detalles" y "Editar" desde el menú ⋮', async () => {
    await page.getByRole('button', { name: 'Más opciones de Alfarería inicial' }).click();
    await page.getByRole('button', { name: 'Más detalles de Alfarería inicial' }).click();
    await expect(page.getByText('Visible para tus clientes')).toBeVisible();
    await page.getByRole('button', { name: 'Editar Alfarería inicial' }).click();
    await page.getByLabel('Nombre del servicio').fill('Torno de alfarería');
    await page.getByLabel('Duración: minutos').fill('0');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('1 h · $ 55.000')).toBeVisible();
    await expect(page.getByText('Torno de alfarería')).toBeVisible();
  });

  await test.step('desactivar y volver a activar', async () => {
    await page.getByRole('button', { name: 'Más opciones de Torno de alfarería' }).click();
    await page.getByRole('button', { name: 'Desactivar Torno de alfarería' }).click();
    await expect(page.getByText('Desactivado', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Más opciones de Torno de alfarería' }).click();
    await page.getByRole('button', { name: 'Activar Torno de alfarería' }).click();
    await expect(page.getByText('Desactivado', { exact: true })).toHaveCount(0);
  });

  await test.step('preparación y paso de horarios se editan desde el lápiz', async () => {
    await expect(page.getByText('Preparación: 15 min después de cada servicio')).toBeVisible();
    await page.getByRole('button', { name: 'Editar los horarios' }).click();
    const minus = page.getByRole('button', { name: 'Menos. Preparación' });
    await minus.click();
    const prep = page.getByLabel('Preparación', { exact: true });
    await expect(prep).toHaveValue('10 min');
    await prep.fill('32');
    await prep.blur();
    await expect(prep).toHaveValue('30 min');
    await prep.fill('0');
    await prep.blur();
    await expect(prep).toHaveValue('0 min');
    await expect(minus).toBeDisabled();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos los horarios.')).toBeVisible();
    await expect(page.getByText('Preparación: 0 min después de cada servicio')).toBeVisible();
    await expect(page.getByText('Horarios de inicio')).toHaveCount(0);
  });

  await test.step('un servicio se borra después de confirmar', async () => {
    await page.getByRole('button', { name: 'Más opciones de Torno de alfarería' }).click();
    await page.getByRole('button', { name: 'Borrar Torno de alfarería' }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Borramos el servicio.')).toBeVisible();
    await expect(page.getByText('Todavía no cargaste servicios.')).toBeVisible();
  });
});
