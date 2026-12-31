import { expect, test } from '@playwright/test';

import { createBusiness, fillNewSlot, onboard, openBookings, reserveAndPay } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-pasos-${RUN_ID}`;

test('el profe nuevo completa cada paso desde su link y la lista se va achicando hasta desaparecer', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();
  const loadClasses = teacher.getByRole('link', { name: /Cargar horarios/ });
  const loadPrices = teacher.getByRole('link', { name: /Cargar precios/ });
  const loadPayment = teacher.getByRole('link', { name: /Cargar datos de cobro/ });
  const priceField = teacher.getByLabel(/^Precio por \S+ suelt[oa] \(en pesos\)$/);

  await test.step('comercio nuevo: faltan los tres pasos y "precio" lleva al campo', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Pasos');
    await createBusiness(teacher, { name: `Pasos ${RUN_ID}`, slug: SLUG });
    await expect(loadClasses).toBeVisible();
    await expect(loadPrices).toBeVisible();
    await expect(loadPayment).toBeVisible();
    await loadPrices.click();
    await expect(priceField).toBeFocused();
  });

  await test.step('la página pública del profe avisa lo que falta y su link abre el alta', async () => {
    await teacher.goto(`/${SLUG}`);
    await teacher.getByRole('link', { name: 'Cargar horarios' }).click();
    await expect(teacher.getByLabel('Nombre del horario')).toBeVisible();
    await teacher.getByRole('button', { name: 'Cancelar' }).click();
    await expect(teacher.getByLabel('Nombre del horario')).toHaveCount(0);
  });

  await test.step('desde la checklist se crea la primera clase', async () => {
    await teacher.goto('/');
    await loadClasses.click();
    await fillNewSlot(teacher, { title: 'Alfarería pasos', daysAhead: 3 });
    await expect(loadClasses).toHaveCount(0);
    // A done step stays a link: it reopens the form to load another one.
    await teacher.getByRole('link', { name: / en la agenda · Hecho/ }).click();
    await expect(teacher.getByLabel('Nombre del horario')).toBeVisible();
    await teacher.getByRole('button', { name: 'Cancelar' }).click();
    await expect(teacher.getByLabel('Nombre del horario')).toHaveCount(0);
  });

  await test.step('"datos de cobro" lleva al alias', async () => {
    await loadPayment.click();
    // The link opens the editor with the alias focused.
    await expect(teacher.getByLabel('Alias o CBU/CVU')).toBeFocused();
    await teacher.getByRole('button', { name: 'Cancelar' }).click();
    await expect(teacher.getByLabel('Alias o CBU/CVU')).toHaveCount(0);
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
