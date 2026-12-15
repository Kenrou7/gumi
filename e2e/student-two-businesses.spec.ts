import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SHOPS = [
  { slug: `e2e-dos-a-${RUN_ID}`, name: `Dos A ${RUN_ID}`, title: `Yoga A ${RUN_ID}` },
  { slug: `e2e-dos-b-${RUN_ID}`, name: `Dos B ${RUN_ID}`, title: `Yoga B ${RUN_ID}` },
];

test('una alumna en dos comercios ve los turnos de ambos y elige cuál ver en Clases', async ({
  browser,
}) => {
  await test.step('dos profes publican un comercio con una clase cada uno', async () => {
    for (const shop of SHOPS) {
      const teacher = await (await browser.newContext()).newPage();
      await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
      await onboard(teacher, `Profe ${shop.name}`);
      await createBusiness(teacher, { name: shop.name, slug: shop.slug });
      await addSlot(teacher, { title: shop.title, daysAhead: 3 });
    }
  });

  const student = await (await browser.newContext()).newPage();
  await signInAsNewUser(student, uniqueEmail('alu'), '/');
  await onboard(student, 'Alumna Dos Comercios');

  await test.step('reserva una clase en cada comercio', async () => {
    for (const shop of SHOPS) {
      await student.goto(`/${shop.slug}`);
      await student.getByRole('button', { name: 'Reservar' }).first().click();
      await expect(student.getByText(/Pendiente: tu profe/).first()).toBeVisible();
    }
  });

  await test.step('Mis turnos lista las reservas de los dos comercios', async () => {
    await student.getByRole('tab', { name: 'Mis turnos' }).click();
    for (const shop of SHOPS) {
      await expect(student.getByText(shop.title).first()).toBeVisible();
      await expect(student.getByText(shop.name).first()).toBeVisible();
    }
  });

  await test.step('Clases deja elegir el comercio', async () => {
    await student.getByRole('tab', { name: 'Clases' }).click();
    for (const shop of [...SHOPS].reverse()) {
      await student.getByRole('radio', { name: shop.name }).click();
      await expect(student.getByText(shop.title).first()).toBeVisible();
    }
  });
});
