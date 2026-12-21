import { expect, test, type Locator, type Page } from '@playwright/test';

import { dayLabelInDays } from './support/dates';
import {
  addSlot,
  createBusiness,
  onboard,
  openBookings,
  openBusinessSection,
  reserveAndPay,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `borrar-${RUN_ID}`;

/** "Ver detalle" of the Alfarería class `days` from now (10:00, so always ahead). */
function classOn(page: Page, days: number, state = ''): Locator {
  return page.getByRole('button', {
    name: new RegExp(`^Ver detalle: Alfarería .*${dayLabelInDays(days)} a las 10:00, ${state}`),
  });
}

/**
 * The list shows one week and keeps the last one on screen while the next loads: on each week,
 * give the class time to show up before moving on.
 */
async function findInWeeks(page: Page, target: Locator): Promise<Locator> {
  const heading = page.getByRole('heading', { name: /^Semana del / });
  for (let week = 0; week < 3; week += 1) {
    try {
      await expect(target).toBeVisible({ timeout: 4_000 });
      return target;
    } catch {
      const shown = (await heading.textContent()) ?? '';
      await page.getByRole('button', { name: 'Semana siguiente' }).click();
      await expect(heading).not.toHaveText(shown);
    }
  }
  await expect(target).toBeVisible();
  return target;
}

/** Reloads the app on the agenda, back on this week and with fresh data. */
async function reloadAgenda(page: Page) {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Agenda' }).click();
  await expect(page.getByRole('radio', { name: 'Lista' })).toBeChecked();
}

test('el profe borra una sola clase de un horario, una suelta y, si tiene reservas, se le ofrece cancelarla', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('profe: comercio con un horario semanal, en vista lista', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe-borrar'), '/');
    await onboard(teacher, 'Profe Borrar');
    await createBusiness(teacher, { name: `Taller Borrar ${RUN_ID}`, slug: SLUG });
    await addSlot(teacher, { title: 'Alfarería', daysAhead: 1 });
    await teacher.getByRole('radio', { name: 'Lista' }).click();
  });

  await test.step('borra solo la primera clase: las otras semanas siguen', async () => {
    await (await findInWeeks(teacher, classOn(teacher, 1))).click();
    await teacher.getByRole('button', { name: 'Borrar clase' }).click();
    await teacher.getByRole('button', { name: 'Solo esta clase' }).click();
    await expect(teacher.getByText(/Las otras semanas del horario no cambian/)).toBeVisible();
    await teacher.getByRole('button', { name: 'Sí, borrar' }).click();
    await expect(teacher.getByText('Borramos la clase.')).toBeVisible();
    await expect(classOn(teacher, 1)).toBeHidden();
    await findInWeeks(teacher, classOn(teacher, 8));
  });

  await test.step('alumna reserva la próxima clase; el profe borra el horario y esa queda suelta', async () => {
    await openBookings(teacher);
    await signInAsNewUser(student, uniqueEmail('alumna-borrar'), '/');
    await onboard(student, 'Alumna Borrar');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);

    await reloadAgenda(teacher);
    await (await findInWeeks(teacher, classOn(teacher, 8, '1 reservados'))).click();
    await teacher.getByRole('button', { name: 'Borrar clase' }).click();
    await teacher.getByRole('button', { name: 'Todas las semanas' }).click();
    await teacher.getByRole('button', { name: 'Sí, borrar el horario' }).click();
    await expect(teacher.getByText('Borramos el horario.')).toBeVisible();
  });

  await test.step('con reservas no se borra: se ofrece cancelarla', async () => {
    await reloadAgenda(teacher);
    await (await findInWeeks(teacher, classOn(teacher, 8, '1 reservados'))).click();
    await teacher.getByRole('button', { name: 'Borrar clase' }).click();
    // A class without a weekly schedule skips the scope choice.
    await expect(teacher.getByRole('button', { name: 'Solo esta clase' })).toBeHidden();
    await expect(
      teacher.getByText(/tiene 1 lugar reservado, así que no se puede borrar/),
    ).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Sí, cancelarla' })).toBeVisible();
    await teacher.getByRole('button', { name: 'No, dejarla' }).click();
    // Back on the panel; Escape closes it (the modal listens once its fade-in ends).
    const trash = teacher.getByRole('button', { name: 'Borrar clase' });
    await expect(trash).toBeVisible();
    await expect(async () => {
      await teacher.keyboard.press('Escape');
      await expect(trash).toHaveCount(0, { timeout: 500 });
    }).toPass();
  });

  await test.step('sin reservas, la clase suelta se borra', async () => {
    await openBusinessSection(teacher, 'Solicitudes');
    await teacher.getByRole('button', { name: 'Rechazar pago' }).click();
    await expect(teacher.getByText(/Rechazamos el pedido de Alumna Borrar/)).toBeVisible();

    await reloadAgenda(teacher);
    await (await findInWeeks(teacher, classOn(teacher, 8, '0 reservados'))).click();
    await teacher.getByRole('button', { name: 'Borrar clase' }).click();
    await expect(teacher.getByText('¿Borrar esta clase?')).toBeVisible();
    await teacher.getByRole('button', { name: 'Sí, borrar' }).click();
    await expect(teacher.getByText('Borramos la clase.')).toBeVisible();
    await expect(classOn(teacher, 8)).toBeHidden();
  });
});
