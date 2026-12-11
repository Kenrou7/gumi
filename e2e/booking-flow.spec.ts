import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const BUSINESS_NAME = `Estudio E2E ${RUN_ID}`;
const SLUG = `e2e-${RUN_ID}`;
const CLASSES = [
  // Far enough ahead that cancelling is always inside the 24 h free window.
  { title: 'Yoga A', daysAhead: 3 },
  { title: 'Yoga B', daysAhead: 4 },
] as const;

test('profe crea comercio y horarios; alumno reserva, el profe aprueba con pack y cancelar devuelve el crédito', async ({
  browser,
}) => {
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe: onboarding, comercio y dos horarios', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe E2E');
    await createBusiness(teacherPage, { name: BUSINESS_NAME, slug: SLUG });
    for (const slot of CLASSES) await addSlot(teacherPage, slot);
  });

  await test.step('profe carga precios y el alumno los ve con el ahorro', async () => {
    await teacherPage.getByRole('tab', { name: 'Ajustes' }).click();
    await teacherPage.getByLabel('Precio por clase suelta (en pesos)').fill('30000');
    await teacherPage.getByRole('button', { name: 'Guardar precio de la clase' }).click();
    await expect(teacherPage.getByText('Guardamos el precio de la clase.')).toBeVisible();
    await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
    await teacherPage.getByLabel('Cantidad de clases').fill('4');
    await teacherPage.getByLabel('Precio total del pack (en pesos)').fill('110000');
    await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
    await expect(teacherPage.getByText('Guardamos el pack.')).toBeVisible();
    // A second pack of the same size is rejected by the form.
    await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
    await teacherPage.getByLabel('Cantidad de clases').fill('4');
    await teacherPage.getByLabel('Precio total del pack (en pesos)').fill('100000');
    await teacherPage.getByRole('button', { name: 'Agregar pack' }).click();
    await expect(teacherPage.getByText('Ya tenés un pack de 4 clases.')).toBeVisible();
    await teacherPage.getByRole('button', { name: 'Cancelar' }).click();
  });

  await test.step('alumno nuevo, sin sumarse antes ni créditos: la reserva queda pendiente', async () => {
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno E2E');
    await studentPage.goto(`/${SLUG}`);
    await expect(studentPage.getByLabel(/^Clase suelta: \$ 30\.000/)).toBeVisible();
    await expect(studentPage.getByText(/\$ 27\.500 por clase · ahorrás 8 %/)).toBeVisible();
    // The slot repeats weekly, so each class shows up more than once.
    await expect(studentPage.getByText('Yoga A').first()).toBeVisible();
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await expect(studentPage.getByText('Lugar guardado.')).toBeVisible();
    await expect(studentPage.getByText('Tus créditos: 0')).toBeVisible();
    await expect(studentPage.getByText(/Pendiente: tu profe/)).toBeVisible();
  });

  await test.step('profe aprueba la solicitud cargando un pack de 3', async () => {
    await teacherPage.getByRole('tab', { name: 'Solicitudes' }).click();
    await expect(teacherPage.getByText('Alumno E2E')).toBeVisible();
    await teacherPage.getByLabel('Créditos').fill('3');
    await teacherPage.getByRole('button', { name: 'Aprobar' }).click();
    await expect(teacherPage.getByText('Aprobamos a Alumno E2E con 3 créditos.')).toBeVisible();
    await teacherPage.getByRole('tab', { name: 'Alumnos' }).click();
    // Approving confirms the pending booking and spends one of the three.
    await expect(teacherPage.getByText('2 créditos')).toBeVisible();
  });

  await test.step('alumno reserva con créditos y se le descuenta 1', async () => {
    await studentPage.goto(`/${SLUG}`);
    await expect(studentPage.getByText('Tus créditos: 2')).toBeVisible();
    // Sessions are chronological: the first bookable one is Yoga B (Yoga A is already booked).
    await studentPage.getByRole('button', { name: 'Reservar' }).first().click();
    await expect(studentPage.getByText('¡Reservado! Te descontamos 1 crédito.')).toBeVisible();
    await expect(studentPage.getByText('Tus créditos: 1')).toBeVisible();
  });

  await test.step('alumno cancela y recupera el crédito', async () => {
    // The public business page has no tab bar: load the app home (the gate redirects there).
    await studentPage.goto('/');
    await studentPage.getByRole('tab', { name: 'Mis turnos' }).click();
    await expect(studentPage.getByText('1 crédito disponible')).toBeVisible();
    // Upcoming bookings are sorted soonest-first: Yoga B (the confirmed one) is the last card.
    await studentPage.getByRole('button', { name: 'Cancelar turno' }).last().click();
    await studentPage.getByRole('button', { name: 'Sí, cancelar' }).click();
    await expect(studentPage.getByText('2 créditos disponibles')).toBeVisible();
  });
});
