import { expect, test } from '@playwright/test';

import { createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('un modal se cierra al tocar afuera; con cambios sin guardar pide confirmación', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('modal'), '/');
  await onboard(page, 'Profe Modal');
  await createBusiness(page, { name: `Modal ${RUN_ID}`, slug: `e2e-modal-${RUN_ID}` });

  const nameField = page.getByLabel('Nombre de la clase');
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
