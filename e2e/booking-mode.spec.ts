import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-formato-${RUN_ID}`;

test('formato de reserva: se elige al crear, se prepara antes de activar y el cambio es inmediato', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('profe'), '/');
  await onboard(page, 'Profe Formato');
  await createBusiness(page, { name: `Estudio Formato ${RUN_ID}`, slug: SLUG });
  await addSlot(page, { title: 'Alfarería', daysAhead: 2 });
  await openBusinessSection(page, 'Datos del comercio');

  await test.step('en horarios fijos solo se ve lo de horarios fijos', async () => {
    await expect(page.getByRole('heading', { name: 'Agenda de horarios' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Agregar servicio' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Disponibilidad' })).toHaveCount(0);
  });

  await test.step('sin servicio ni franjas avisa qué falta y, al aceptar, abre el formulario para cargarlo', async () => {
    await page.getByRole('button', { name: 'Editar cómo reservan' }).click();
    await page.getByRole('radio', { name: /^Horas libres/ }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText(/^Para pasar a horas libres primero falta cargar/)).toBeVisible();
    await expect(page.getByText('• Cargá al menos un servicio activo.')).toBeVisible();
    await expect(page.getByText('• Cargá al menos una franja de disponibilidad.')).toBeVisible();
    await page.getByRole('button', { name: 'Aceptar' }).click();

    await page.getByLabel('Nombre del servicio').fill('Torno');
    await page.getByLabel('Duración: horas').fill('1');
    await page.getByLabel('Duración: minutos').fill('0');
    await page.getByLabel('Precio (en pesos)').fill('40000');
    await page.getByRole('button', { name: 'Aceptar' }).click();

    // Con el servicio cargado, el aviso sigue con lo que falta.
    await expect(page.getByText('• Cargá al menos una franja de disponibilidad.')).toBeVisible();
    await expect(page.getByText('• Cargá al menos un servicio activo.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await page.getByRole('button', { name: 'Agregar franja' }).click();
    await page.getByLabel('Desde, franja 1').fill('1600');
    await page.getByLabel('Hasta, franja 1').fill('2000');
    await page.getByRole('button', { name: 'Aceptar' }).click();
  });

  await test.step('con lo mínimo cargado, la confirmación cuenta qué pasa y el cambio es inmediato', async () => {
    await expect(
      page.getByText('No se cancela ninguna reserva ni se tocan los créditos.'),
    ).toBeVisible();
    await expect(page.getByText(/Dejan de ofrecerse \d+ clases? sin anotados/)).toBeVisible();
    await page.getByRole('button', { name: 'No, dejarlo como está' }).click();
    await expect(page.getByRole('heading', { name: 'Agenda de horarios' })).toBeVisible();

    await page.getByRole('button', { name: 'Editar cómo reservan' }).click();
    await page.getByRole('radio', { name: /^Horas libres/ }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
    await expect(page.getByText('Listo, cambiamos cómo reservan.')).toBeVisible();
  });

  await test.step('en horas libres se ven Servicios y Disponibilidad, no la agenda de horarios', async () => {
    await expect(page.getByRole('button', { name: 'Agregar servicio' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Agenda de horarios' })).toHaveCount(0);
  });

  await test.step('volver a horarios fijos también es inmediato', async () => {
    await page.getByRole('button', { name: 'Editar cómo reservan' }).click();
    await page.getByRole('radio', { name: /^Horarios fijos/ }).click();
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
    await expect(page.getByText('Listo, cambiamos cómo reservan.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Agenda de horarios' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Agregar servicio' })).toHaveCount(0);
  });
});
