import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

test('la vista por defecto y el inicio de semana se eligen en Ajustes y se recuerdan', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('calajustes'), '/');
  await onboard(page, 'Profe Ajustes Calendario');
  await createBusiness(page, { name: `Estudio Cal ${RUN_ID}`, slug: `cal-${RUN_ID}` });
  await addSlot(page, { title: 'Yoga', daysAhead: 2 });
  // A teacher starts on the calendar by default.
  await expect(page.getByRole('radio', { name: 'Calendario' })).toBeChecked();
  const weekLabel = page.getByRole('heading', { name: /^Semana del / });
  const mondayWeek = await weekLabel.innerText();

  await page.goto('/ajustes');
  await expect(page.getByRole('radio', { name: 'Automática' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Lunes' })).toBeChecked();
  await page.getByRole('radio', { name: 'Lista' }).click();
  await page.getByRole('radio', { name: 'Domingo' }).click();
  await expect(page.getByRole('radio', { name: 'Domingo' })).toBeChecked();

  // Both survive a reload and apply to the agenda.
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Lista' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Domingo' })).toBeChecked();
  await page.goto('/comercio');
  await expect(page.getByRole('radio', { name: 'Lista' })).toBeChecked();
  // The week now starts one day earlier, so the label changes.
  await expect(weekLabel).not.toHaveText(mondayWeek);
});

test('cambiar la vista o el inicio de semana en Ajustes se ve en la Agenda sin recargar', async ({
  page,
}) => {
  await signInAsNewUser(page, uniqueEmail('calajustes2'), '/');
  await onboard(page, 'Profe Ajustes Vivo');
  await createBusiness(page, { name: `Estudio Vivo ${RUN_ID}`, slug: `vivo-${RUN_ID}` });
  await addSlot(page, { title: 'Yoga', daysAhead: 2 });
  await expect(page.getByRole('radio', { name: 'Calendario' })).toBeChecked();
  const weekLabel = page.getByRole('heading', { name: /^Semana del / });
  const mondayWeek = await weekLabel.innerText();

  // Tabs only: no navigation that reloads the page.
  await page.getByRole('tab', { name: 'Ajustes' }).click();
  // The Agenda stays mounted behind Ajustes and has its own "Lista" radio: scope by group.
  await page
    .getByRole('radiogroup', { name: 'Vista por defecto de las reservas' })
    .getByRole('radio', { name: 'Lista' })
    .click();
  await page.getByRole('radio', { name: 'Domingo' }).click();
  await page.getByRole('tab', { name: 'Agenda' }).click();

  await expect(
    page.getByRole('radiogroup', { name: 'Cómo ver las reservas' }).getByRole('radio', {
      name: 'Lista',
    }),
  ).toBeChecked();
  await expect(weekLabel).not.toHaveText(mondayWeek);
});
