import { expect, test } from '@playwright/test';

import { createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('un modal se cierra al tocar afuera; con cambios sin guardar pide confirmación', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('modal'), '/');
  await onboard(page, 'Profe Modal');
  await createBusiness(page, { name: `Modal ${RUN_ID}`, slug: `e2e-modal-${RUN_ID}` });

  const nameField = page.getByLabel('Nombre del horario');
  const openForm = async () => {
    await page.getByRole('button', { name: 'Agregar horario' }).first().click();
    await expect(nameField).toBeVisible();
  };
  // The modal only listens for Escape once its fade-in ends: keep pressing until it reacts.
  const pressEscapeUntilClosed = () =>
    expect(async () => {
      await page.keyboard.press('Escape');
      await expect(nameField).toHaveCount(0, { timeout: 500 });
    }).toPass();

  await openForm();
  // Untouched form: tapping the dimmed area closes it without asking.
  await page.mouse.click(5, 5);
  await expect(nameField).toHaveCount(0);

  // Escape closes it too.
  await openForm();
  await pressEscapeUntilClosed();

  // With edits: asks first; declining keeps the form and its text.
  await openForm();
  await nameField.fill('Yoga');
  page.once('dialog', (dialog) => void dialog.dismiss());
  await page.mouse.click(5, 5);
  await expect(nameField).toHaveValue('Yoga');

  // Accepting discards.
  page.on('dialog', (dialog) => void dialog.accept());
  await pressEscapeUntilClosed();
});

test('Mi comercio lleva a la Agenda con el formulario de horario abierto', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('horarios'), '/');
  await onboard(page, 'Profe Horarios');
  await createBusiness(page, { name: `Horarios ${RUN_ID}`, slug: `e2e-horarios-${RUN_ID}` });

  await openBusinessSection(page, 'Datos del comercio');
  await expect(page.getByRole('heading', { name: 'Agenda de horarios' })).toBeVisible();
  // The Agenda tab stays mounted behind, with its own button of the same name: ours is the last.
  await page.getByRole('button', { name: 'Agregar horario' }).last().click();
  await expect(page.getByLabel('Nombre del horario')).toBeVisible();
});
