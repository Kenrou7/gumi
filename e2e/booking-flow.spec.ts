import { expect, test, type Page } from '@playwright/test';

import { signInAsNewUser, uniqueEmail } from './support/users';
import { weekdayLabelInDays } from './support/dates';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const BUSINESS_NAME = `Estudio E2E ${RUN_ID}`;
const SLUG = `e2e-${RUN_ID}`;
const CLASSES = [
  // Far enough ahead that cancelling is always inside the 24 h free window.
  { title: 'Yoga A', daysAhead: 3 },
  { title: 'Yoga B', daysAhead: 4 },
] as const;

async function onboard(page: Page, fullName: string) {
  await page.goto('/');
  await page.getByLabel('Nombre y apellido').fill(fullName);
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Continuar' }).click();
}

async function createBusiness(page: Page) {
  // Everyone starts as a student; the teacher area opens after creating a business.
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Crear mi comercio' }).click();
  await page.getByLabel('Nombre del comercio').fill(BUSINESS_NAME);
  const link = page.getByLabel('Tu link');
  await link.fill(SLUG);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Crear comercio' }).click();
}

async function addSlot(page: Page, slot: (typeof CLASSES)[number]) {
  await page.getByRole('button', { name: 'Agregar horario' }).first().click();
  await page.getByRole('radio', { name: weekdayLabelInDays(slot.daysAhead) }).click();
  await page.getByLabel('Nombre de la clase').fill(slot.title);
  await page.getByLabel('Hora de inicio').fill('10:00');
  await page.getByRole('button', { name: 'Guardar horario' }).click();
  // The previous slot's toast may still be on screen: check the newest one.
  await expect(page.getByText('Agregamos el horario.').last()).toBeVisible();
}

test('profe crea comercio y horarios; alumno reserva, el profe aprueba con pack y cancelar devuelve el crédito', async ({
  browser,
}) => {
  const teacherPage = await (await browser.newContext()).newPage();
  const studentPage = await (await browser.newContext()).newPage();

  await test.step('profe: onboarding, comercio y dos horarios', async () => {
    await signInAsNewUser(teacherPage, uniqueEmail('profe'), '/');
    await onboard(teacherPage, 'Profe E2E');
    await createBusiness(teacherPage);
    await expect(teacherPage.getByRole('heading', { name: 'Horarios de la semana' })).toBeVisible();
    for (const slot of CLASSES) await addSlot(teacherPage, slot);
  });

  await test.step('alumno sin créditos: la reserva queda pendiente', async () => {
    await signInAsNewUser(studentPage, uniqueEmail('alumno'), '/');
    await onboard(studentPage, 'Alumno E2E');
    await studentPage.goto(`/${SLUG}`);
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
