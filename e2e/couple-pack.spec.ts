import { expect, test } from '@playwright/test';

import {
  addSlot,
  createBusiness,
  onboard,
  openBusinessSection,
  savePaymentInfo,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-pareja-${RUN_ID}`;

test('pack de pareja: el alumno compra el pack especial, suma a su acompañante y el profe ve "Ana + Juan · 2 lugares"', async ({
  browser,
}) => {
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe: comercio, clase, precio, pack de pareja y datos de cobro', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe Pareja');
    await createBusiness(teacherPage, { name: `Estudio Pareja ${RUN_ID}`, slug: SLUG });
    await addSlot(teacherPage, { title: 'Yoga pareja', daysAhead: 3 });

    await openBusinessSection(teacherPage, 'Datos del comercio');
    const singlePrice = teacherPage.getByLabel(/^Precio por \S+ suelt[oa] \(en pesos\)$/);
    await singlePrice.fill('30000');
    await expect(singlePrice).toHaveValue('$ 30.000');
    // Borrar y tipear en el medio no manda el cursor al final.
    await singlePrice.press('ArrowLeft');
    await singlePrice.press('ArrowLeft');
    await singlePrice.press('Backspace');
    await expect(singlePrice).toHaveValue('$ 3.000');
    await singlePrice.pressSequentially('5');
    await expect(singlePrice).toHaveValue('$ 30.500');
    await singlePrice.fill('30000');
    await teacherPage.getByRole('button', { name: /^Guardar precio de/ }).click();
    await expect(teacherPage.getByText(/^Guardamos el precio de/)).toBeVisible();
    await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
    await teacherPage.getByLabel('Nombre del pack').fill('Pack Pareja');
    await teacherPage.getByLabel(/^Personas por \S+$/).fill('2');
    await teacherPage.getByLabel(/^Cantidad de \S+$/).fill('2');
    await teacherPage.getByLabel('Precio total del pack (en pesos)').fill('50000');
    await teacherPage.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacherPage.getByText('Guardamos el pack.')).toBeVisible();

    await savePaymentInfo(teacherPage, 'gumi.pareja', 'Profe Pareja');
  });

  await test.step('alumna: ve el pack aparte, lo elige a mano y el comprobante dice Pack Pareja', async () => {
    await signInAsNewUser(studentPage, uniqueEmail('alumna'), '/');
    await onboard(studentPage, 'Ana Pareja');
    await studentPage.goto(`/${SLUG}`);
    await studentPage.getByRole('button', { name: 'Más opciones de Pack Pareja' }).click();
    await expect(studentPage.getByText(/2 clases × 2 personas = 4 clases/)).toBeVisible();
    await studentPage.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await studentPage.getByRole('button', { name: 'Revisar mi reserva' }).click();
    // Not part of the automatic total: the cheapest plan is the single class, picked by hand.
    await studentPage
      .getByRole('radio', { name: /1 clase/ })
      .first()
      .click();
    await expect(studentPage.getByLabel('Total a pagar: $ 30.000')).toBeVisible();
    await studentPage.getByRole('radio', { name: /Pack Pareja/ }).click();
    await expect(studentPage.getByLabel('Total a pagar: $ 50.000')).toBeVisible();
    await expect(studentPage.getByText('gumi.pareja')).toBeVisible();
    await studentPage.getByRole('button', { name: 'Confirmar y ver cómo pagar' }).click();
    await expect(studentPage.getByLabel('Total a transferir: $ 50.000')).toBeVisible();
    await expect(studentPage.getByText(/Pack Pareja/).first()).toBeVisible();
  });

  await test.step('profe confirma el pago', async () => {
    await openBusinessSection(teacherPage, 'Solicitudes');
    await expect(teacherPage.getByText(/Esperando pago: \$ 50\.000/)).toBeVisible();
    await teacherPage.getByRole('button', { name: 'Confirmar pago' }).click();
    await expect(teacherPage.getByText('Confirmamos el pago de Ana Pareja.')).toBeVisible();
  });

  await test.step('alumna suma a su acompañante desde el detalle de la Agenda', async () => {
    await studentPage.goto('/');
    // The class is three days ahead: this week or the next one.
    const row = studentPage.getByRole('button', { name: /^Ver detalle: Yoga pareja/ });
    await expect(studentPage.getByRole('button', { name: 'Nueva reserva' })).toBeVisible();
    if (!(await row.isVisible())) {
      await studentPage.getByRole('button', { name: 'Semana siguiente' }).click();
    }
    await row.click();
    await studentPage.getByRole('button', { name: 'Sumar acompañante' }).click();
    await studentPage.getByLabel('Nombre de tu acompañante (opcional)').fill('Juan');
    await studentPage.getByRole('button', { name: 'Guardar' }).click();
    await expect(studentPage.getByText('Vas con Juan (2 lugares)')).toBeVisible();
  });

  await test.step('profe ve a los dos y los 2 lugares', async () => {
    // The booked class is the one 3 days ahead, which may fall in next week's page.
    await teacherPage.goto('/');
    await teacherPage.getByRole('radio', { name: 'Lista' }).click();
    const detail = teacherPage.getByRole('button', { name: /^Ver detalle: Yoga pareja/ });
    await expect(
      detail.or(teacherPage.getByText('No hay clases en esta semana')).first(),
    ).toBeVisible();
    if (!(await detail.first().isVisible())) {
      await teacherPage.getByRole('button', { name: 'Semana siguiente' }).click();
    }
    await detail.first().click();
    await expect(teacherPage.getByText(/Ana Pareja \+ Juan/)).toBeVisible();
    await expect(teacherPage.getByText(/2 lugares/).first()).toBeVisible();
  });
});
