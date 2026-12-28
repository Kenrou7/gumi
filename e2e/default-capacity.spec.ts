import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('el cupo por defecto se edita en Datos del comercio y un horario nuevo arranca con él', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('prof'), '/');
  await onboard(page, 'Profe Cupo');
  await createBusiness(page, { name: `Cupo ${RUN_ID}`, slug: `e2e-cupo-${RUN_ID}` });

  await test.step('la Agenda ya no muestra el cupo por defecto', async () => {
    await expect(page.getByRole('button', { name: 'Agregar horario' }).first()).toBeVisible();
    await expect(page.getByText('Cupo por defecto')).toHaveCount(0);
  });

  await test.step('se edita con el lápiz de Datos del comercio', async () => {
    await openBusinessSection(page, 'Datos del comercio');
    await page.getByRole('button', { name: 'Editar el cupo por defecto' }).click();
    await page.getByRole('textbox', { name: 'Cupo por defecto' }).fill('7');
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await expect(page.getByText('Guardamos el cupo.')).toBeVisible();
  });

  await test.step('un horario nuevo arranca con el cupo guardado', async () => {
    await page.getByRole('tab', { name: 'Agenda' }).click();
    await page.getByRole('button', { name: 'Agregar horario' }).first().click();
    await expect(page.getByText('Vacío = 7 lugares', { exact: false })).toBeVisible();
  });
});
