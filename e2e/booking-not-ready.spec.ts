import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-cerrado-${RUN_ID}`;
const NAME = `Cerrado ${RUN_ID}`;

test('sin precios ni datos de cobro el comercio no abre reservas ni sale en Explorar; al cargarlos sí', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('profe: comercio con una clase pero sin precios', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Cerrado');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga cerrada', daysAhead: 3 });
  });

  await test.step('alumna: el link avisa que no abrió las reservas y no sale en Explorar', async () => {
    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Cerrado');
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Este comercio todavía no abrió las reservas')).toBeVisible();
    await expect(student.getByRole('button', { name: 'Reservar' })).toHaveCount(0);
    await student.goto('/explorar');
    await student.getByLabel('Buscar comercio').fill(RUN_ID);
    await expect(student.getByText(NAME)).toHaveCount(0);
  });

  await test.step('profe carga precio y alias: la alumna ve las clases y el comercio sale en Explorar', async () => {
    await openBookings(teacher);
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Yoga cerrada').first()).toBeVisible();
    await expect(student.getByRole('button', { name: 'Reservar' }).first()).toBeVisible();
    await student.goto('/explorar');
    await student.getByLabel('Buscar comercio').fill(RUN_ID);
    await expect(student.getByText(NAME).first()).toBeVisible();
  });
});
