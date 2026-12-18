import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings, reserveAndPay } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-pasos-${RUN_ID}`;

test('el profe nuevo ve qué le falta para abrir reservas y la lista se va achicando hasta desaparecer', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();
  const loadClasses = teacher.getByRole('link', { name: 'Cargar horarios' });
  const loadPrices = teacher.getByRole('link', { name: 'Cargar precios' });
  const loadPayment = teacher.getByRole('link', { name: 'Cargar datos de cobro' });

  await test.step('comercio nuevo: faltan los tres pasos y cada uno lleva a su pantalla', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Pasos');
    await createBusiness(teacher, { name: `Pasos ${RUN_ID}`, slug: SLUG });
    await expect(loadClasses).toBeVisible();
    await expect(loadPrices).toBeVisible();
    await expect(loadPayment).toBeVisible();
    await loadPrices.click();
    await expect(teacher.getByLabel('Precio por clase suelta (en pesos)')).toBeVisible();
  });

  await test.step('la página pública del profe avisa lo que falta', async () => {
    await teacher.goto(`/${SLUG}`);
    await expect(teacher.getByRole('link', { name: 'Cargar horarios' })).toBeVisible();
  });

  await test.step('con la clase cargada deja de faltar ese paso', async () => {
    await teacher.goto('/');
    await addSlot(teacher, { title: 'Yoga pasos', daysAhead: 3 });
    await expect(loadClasses).toHaveCount(0);
    await expect(loadPrices).toBeVisible();
  });

  await test.step('con precio y cobro la lista desaparece y la alumna reserva', async () => {
    await openBookings(teacher);
    await teacher.goto('/');
    await expect(loadPrices).toHaveCount(0);
    await expect(loadPayment).toHaveCount(0);
    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Pasos');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
  });
});
