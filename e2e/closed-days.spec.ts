import { expect, test } from '@playwright/test';

import { dateFieldInDays, dayLabelInDays } from './support/dates';
import {
  addSlot,
  createBusiness,
  findInWeeks,
  onboard,
  openClosedDays,
  openBookings,
  pickDay,
  reserveAndPay,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `cerrar-${RUN_ID}`;

test('el profe cierra un día: ve cuántas clases y reservas se cancelan, lo confirma y puede borrar el cierre', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();
  const day = dateFieldInDays(1);
  const tomorrowClass = (state: string) =>
    teacher.getByRole('button', {
      name: new RegExp(`^Ver detalle: Alfarería .*${dayLabelInDays(1)} a las 10:00, ${state}`),
    });

  await test.step('profe con un horario; una alumna reserva la clase de mañana', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe-cierre'), '/');
    await onboard(teacher, 'Profe Cierre');
    await createBusiness(teacher, { name: `Taller Cierre ${RUN_ID}`, slug: SLUG });
    await addSlot(teacher, { title: 'Alfarería', daysAhead: 1 });
    await openBookings(teacher);
    await signInAsNewUser(student, uniqueEmail('alumna-cierre'), '/');
    await onboard(student, 'Alumna Cierre');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await teacher.reload();
    await teacher.getByRole('tab', { name: 'Agenda' }).click();
    await teacher.getByRole('radio', { name: 'Lista' }).click();
  });

  await test.step('antes de confirmar muestra lo que se cancela y se puede volver', async () => {
    await openClosedDays(teacher);
    await teacher.getByRole('button', { name: 'Cerrar días' }).click();
    await pickDay(teacher, 'Desde', 1);
    await expect(teacher.getByRole('button', { name: 'Desde' })).toContainText(day);
    await teacher.getByLabel('Motivo (opcional)').fill('Feriado');
    await teacher.getByRole('button', { name: 'Ver qué se cancela' }).click();
    await expect(teacher.getByText(/1 clase se cancela\. 1 reserva de alumnos/)).toBeVisible();
    await teacher.getByRole('button', { name: 'No, volver' }).click();
    await expect(teacher.getByRole('button', { name: 'Desde' })).toContainText(day);
    await teacher.getByRole('button', { name: 'Ver qué se cancela' }).click();
    await teacher.getByRole('button', { name: 'Sí, cerrar esos días' }).click();
    await expect(teacher.getByText('Cerramos esos días.')).toBeVisible();
  });

  await test.step('el día queda cerrado con su motivo y la clase cancelada', async () => {
    await openClosedDays(teacher);
    await expect(teacher.getByText(`${day}`).first()).toBeVisible();
    await expect(teacher.getByText('Feriado').first()).toBeVisible();
    await teacher.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    // Tomorrow falls in next week on Sundays, so the list may need to move forward.
    await findInWeeks(
      teacher,
      teacher.getByRole('button', { name: /^Ver detalle: Alfarería .*cancelada/ }).first(),
    );
  });

  await test.step('no se puede cerrar de nuevo el mismo día', async () => {
    await openClosedDays(teacher);
    await teacher.getByRole('button', { name: 'Cerrar días' }).click();
    await pickDay(teacher, 'Desde', 1);
    await teacher.getByRole('button', { name: 'Ver qué se cancela' }).click();
    await expect(teacher.getByText(/se pisan con otro cierre/)).toBeVisible();
    await teacher.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
  });

  await test.step('borrar el cierre avisa que las reservas no vuelven y reactiva la clase', async () => {
    await openClosedDays(teacher);
    await teacher.getByRole('button', { name: `Borrar el cierre del ${day}` }).click();
    await expect(teacher.getByText(/las reservas que se cancelaron no se restauran/)).toBeVisible();
    await teacher.getByRole('button', { name: 'Sí, borrar el cierre' }).click();
    await expect(teacher.getByText('Borramos el cierre.')).toBeVisible();
    await teacher.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await findInWeeks(teacher, tomorrowClass('0 reservados'));
  });
});
