import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `vista-${RUN_ID}`;

test('profe y alumno eligen entre calendario y lista, y reservar funciona en las dos vistas', async ({
  browser,
}) => {
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe: crea comercio y un horario; alterna calendario y lista', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe Vista');
    await createBusiness(teacherPage, { name: `Estudio Vista ${RUN_ID}`, slug: SLUG });
    await addSlot(teacherPage, { title: 'Pilates', daysAhead: 2 });
    // Starts on the calendar; the list shows the same classes with a "Ver detalle" action.
    await expect(teacherPage.getByRole('radio', { name: 'Calendario' })).toBeChecked();
    await teacherPage.getByRole('radio', { name: 'Lista' }).click();
    await expect(teacherPage.getByRole('radio', { name: 'Lista' })).toBeChecked();
    // Two days ahead may fall in next week: the list only shows the week on screen.
    const detail = teacherPage.getByRole('button', { name: /^Ver detalle: Pilates/ });
    const nextWeek = teacherPage.getByRole('button', { name: 'Semana siguiente' });
    await expect(detail.or(teacherPage.getByText('No hay clases en esta semana'))).toBeVisible();
    if (!(await detail.first().isVisible())) await nextWeek.click();
    await expect(detail.first()).toBeVisible();
    // The choice survives a reload.
    await teacherPage.reload();
    await expect(teacherPage.getByRole('radio', { name: 'Lista' })).toBeChecked();
    await openBookings(teacherPage);
  });

  await test.step('alumno: reserva desde el calendario tocando la clase', async () => {
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno Vista');
    await studentPage.goto(`/${SLUG}`);
    // A student starts on the list; switch to the calendar and book from the class card.
    await expect(studentPage.getByRole('radio', { name: 'Lista' })).toBeChecked();
    await studentPage.getByRole('radio', { name: 'Calendario' }).click();
    await expect(studentPage.getByRole('radio', { name: 'Calendario' })).toBeChecked();
    const block = studentPage.getByRole('button', { name: /^Pilates \d\d:\d\d/ }).first();
    const nextWeek = studentPage.getByRole('button', { name: 'Semana siguiente' });
    // The grid shows one week; the class two days ahead may be in the next one.
    if (!(await block.isVisible())) await nextWeek.click();
    await block.click();
    await studentPage.getByRole('button', { name: 'Reservar' }).click();
    await expect(studentPage.getByText(/^1 (clase|turno) elegid[ao]$/)).toBeVisible();
  });

  await test.step('alumno: reserva otra clase desde la lista', async () => {
    await studentPage.getByRole('radio', { name: 'Lista' }).click();
    // The class just picked switches to "Quitar", so the first "Reservar" is the next free class.
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await expect(studentPage.getByText(/^2 (clases|turnos) elegid[ao]s$/)).toBeVisible();
  });
});
