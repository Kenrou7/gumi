import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `vivo-${RUN_ID}`;
// The screens in view re-read every 30 s: wait a bit longer than one cycle.
const LIVE = { timeout: 45_000 };

test('lo que hace un lado lo ve el otro sin recargar: la reserva del alumno llega al profe y los créditos del profe al alumno', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe con comercio y un horario; alumno nuevo con la página abierta', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe Vivo');
    await createBusiness(teacherPage, { name: `Estudio vivo ${RUN_ID}`, slug: SLUG });
    await addSlot(teacherPage, { title: 'Yoga viva', daysAhead: 3 });
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno Vivo');
    await studentPage.goto(`/${SLUG}`);
    await expect(studentPage.getByText('Tus créditos: 0')).toBeVisible();
  });

  await test.step('el profe abre Solicitudes vacía; el alumno reserva y aparece sola', async () => {
    await openBusinessSection(teacherPage, 'Solicitudes');
    await expect(teacherPage.getByText('No hay solicitudes pendientes')).toBeVisible();
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await expect(studentPage.getByText(/Pendiente: tu profe/).first()).toBeVisible();
    await expect(teacherPage.getByText('Alumno Vivo')).toBeVisible(LIVE);
  });

  await test.step('el profe suma un crédito y el alumno lo ve en su página abierta', async () => {
    await openBusinessSection(teacherPage, 'Alumnos');
    await teacherPage.getByRole('button', { name: 'Sumar créditos' }).click();
    await teacherPage.getByRole('button', { name: 'Sumar créditos' }).click();
    // The credit goes straight to the pending booking: it is confirmed, so the credit is spent.
    await expect(studentPage.getByText(/Pendiente: tu profe/)).toBeHidden(LIVE);
  });
});
