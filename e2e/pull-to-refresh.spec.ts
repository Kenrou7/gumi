import { expect, test, type Page } from '@playwright/test';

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
const SLUG = `tirar-${RUN_ID}`;

/** A one-finger vertical drag, sent as real touch events (what a phone browser produces). */
async function dragDown(page: Page, distance: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const x = 200;
  const startY = 200;
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y: startY }],
  });
  for (let step = 1; step <= 10; step++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: startY + (distance * step) / 10 }],
    });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('tirar hacia abajo arriba de todo trae los datos nuevos; un gesto corto no', async ({
  page: teacher,
  browser,
}) => {
  test.setTimeout(180_000);
  const student = await (await browser.newContext()).newPage();

  await test.step('profe con una clase y Solicitudes vacía; el alumno reserva', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe'), '/');
    await onboard(teacher, 'Profe Tirar');
    await createBusiness(teacher, { name: `Estudio tirar ${RUN_ID}`, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga tirar', daysAhead: 3 });
    await openBookings(teacher);
    await openBusinessSection(teacher, 'Solicitudes');
    await expect(teacher.getByText('No hay solicitudes pendientes')).toBeVisible();

    await signInAsNewUser(student, uniqueEmail('alumno'), '/');
    await onboard(student, 'Alumno Tirar');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await expect(student.getByText(/Pendiente: el comercio/).first()).toBeVisible();
  });

  await test.step('un gesto corto no actualiza', async () => {
    await dragDown(teacher, 60);
    await expect(teacher.getByLabel('Actualizando')).toBeHidden();
    await expect(teacher.getByText('Alumno Tirar')).toBeHidden();
  });

  await test.step('un gesto largo trae la reserva sin recargar la página', async () => {
    await dragDown(teacher, 300);
    await expect(teacher.getByText('Alumno Tirar')).toBeVisible();
  });
});
