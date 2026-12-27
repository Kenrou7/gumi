import { expect, test } from '@playwright/test';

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
const SLUG = `e2e-valida-${RUN_ID}`;

test('con "Validar cada reserva" una reserva con créditos queda pendiente y el profe la confirma', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('el profe abre el comercio y la alumna tiene 1 crédito', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Valida');
    await createBusiness(teacher, { name: `Valida ${RUN_ID}`, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga valida', daysAhead: 3 });
    await openBookings(teacher);

    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Valida');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);

    await openBusinessSection(teacher, 'Solicitudes');
    await teacher.getByRole('button', { name: 'Confirmar pago' }).click();
    await expect(teacher.getByText('Confirmamos el pago de Alumna Valida.')).toBeVisible();
    // The paid class used its credit: add one by hand for the next booking.
    await openBusinessSection(teacher, 'Alumnos');
    await teacher.getByRole('button', { name: 'Ajustar créditos' }).click();
    await teacher.getByRole('button', { name: 'Más créditos' }).click();
    await teacher.getByRole('button', { name: 'Sumar 1 crédito' }).click();
    await expect(teacher.getByText('1 crédito', { exact: true })).toBeVisible();
  });

  await test.step('el profe activa "Validar cada reserva"', async () => {
    await openBusinessSection(teacher, 'Datos del comercio');
    await teacher.getByRole('button', { name: 'Editar reglas de reserva' }).click();
    await teacher.getByRole('switch', { name: 'Validar cada reserva' }).click();
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByText('Guardamos los cambios.')).toBeVisible();
    await expect(teacher.getByText('Sí, la confirmás vos')).toBeVisible();
  });

  await test.step('la alumna reserva con crédito: queda pendiente y no se descuenta', async () => {
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Tus créditos: 1')).toBeVisible();
    await student.getByRole('button', { name: 'Reservar', exact: true }).first().click();
    await student.getByRole('button', { name: 'Revisar mi reserva' }).click();
    await student.getByRole('button', { name: 'Confirmar reserva' }).click();
    await expect(
      student.getByText(/Queda pendiente hasta que el comercio lo confirme/),
    ).toBeVisible();
    await expect(student.getByText('Tus créditos: 1')).toBeVisible();
  });

  await test.step('el profe la confirma en Solicitudes y recién ahí se descuenta', async () => {
    await openBusinessSection(teacher, 'Solicitudes');
    await teacher.getByRole('button', { name: 'Confirmar reserva' }).click();
    await expect(teacher.getByText('Confirmamos la reserva de Alumna Valida.')).toBeVisible();
    await student.reload();
    await expect(student.getByText('Sin créditos')).toBeVisible();
  });
});
