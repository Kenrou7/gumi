import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBusinessSection } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `avisos-${RUN_ID}`;

test('la campana avisa a cada lado: el profe ve la solicitud con el nombre y la alumna ve la confirmación, y el globito baja al leerla', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe con comercio y un horario; alumno nuevo', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe Avisos');
    await createBusiness(teacherPage, { name: `Estudio avisos ${RUN_ID}`, slug: SLUG });
    await addSlot(teacherPage, { title: 'Yoga avisada', daysAhead: 3 });
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno Aviso');
    await studentPage.goto(`/${SLUG}`);
    await expect(studentPage.getByRole('button', { name: 'Avisos' })).toBeVisible();
  });

  await test.step('el alumno reserva sin créditos y al profe le llega el aviso con el nombre', async () => {
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await expect(studentPage.getByText(/Pendiente: tu profe/).first()).toBeVisible();
    await teacherPage.reload();
    // Dos avisos: el alumno nuevo (se sumó al reservar) y su solicitud.
    await expect(teacherPage.getByRole('button', { name: 'Avisos, 2 sin leer' })).toBeVisible();
    await teacherPage.getByRole('button', { name: 'Avisos, 2 sin leer' }).click();
    await expect(teacherPage.getByText(/Alumno Aviso pidió lugar/)).toBeVisible();
    await expect(teacherPage.getByText(/Alumno Aviso se sumó a/)).toBeVisible();
  });

  await test.step('el profe suma un crédito: la reserva se confirma', async () => {
    await openBusinessSection(teacherPage, 'Alumnos');
    await teacherPage.getByRole('button', { name: 'Sumar créditos' }).click();
    await teacherPage.getByRole('button', { name: 'Sumar créditos' }).click();
  });

  await test.step('la alumna ve el globito, abre el aviso y el globito baja', async () => {
    await studentPage.reload();
    // Dos avisos: los créditos cargados y la reserva confirmada.
    await expect(studentPage.getByRole('button', { name: 'Avisos, 2 sin leer' })).toBeVisible();
    await studentPage.getByRole('button', { name: 'Avisos, 2 sin leer' }).click();
    await expect(studentPage.getByText(/te cargó 1 crédito/)).toBeVisible();
    await studentPage.getByRole('button', { name: /Sin leer\. Tu reserva se confirmó/ }).click();
    await expect(studentPage.getByRole('button', { name: 'Avisos, 1 sin leer' })).toBeVisible();
    await studentPage.getByRole('button', { name: 'Avisos, 1 sin leer' }).click();
    await expect(studentPage.getByText('Tu reserva se confirmó', { exact: false })).toBeVisible();
    await expect(studentPage.getByRole('button', { name: /^Sin leer\. Tu reserva/ })).toBeHidden();
  });
});

test('sin avisos la lista lo dice', async ({ page }) => {
  await signInAsNewUser(page, uniqueEmail('vacio'), '/');
  await onboard(page, 'Alumno Vacío');
  await page.getByRole('button', { name: 'Avisos' }).click();
  await expect(page.getByText('No tenés avisos')).toBeVisible();
});
