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
const OTHER_SLUG = `e2e-otro-${RUN_ID}`;

test('un profe abre el link de otro comercio, reserva y usa Mis turnos y Mi comercio en la misma barra', async ({
  browser,
}) => {
  const otherTeacher = await (await browser.newContext()).newPage();
  const teacher = await (await browser.newContext()).newPage();

  await test.step('otro profe publica un comercio con una clase', async () => {
    await signInAsNewUser(otherTeacher, uniqueEmail('otro'), '/');
    await onboard(otherTeacher, 'Otro Profe');
    await createBusiness(otherTeacher, { name: `Otro ${RUN_ID}`, slug: OTHER_SLUG });
    await addSlot(otherTeacher, { title: 'Pilates ajeno', daysAhead: 3 });
    await openBookings(otherTeacher);
  });

  await test.step('nuestro profe tiene su comercio y abre el link ajeno como alumno', async () => {
    await signInAsNewUser(teacher, uniqueEmail('dual'), '/');
    await onboard(teacher, 'Profe Dual');
    await createBusiness(teacher, { name: `Dual ${RUN_ID}`, slug: `e2e-dual-${RUN_ID}` });
    await addSlot(teacher, { title: 'Mi clase', daysAhead: 3 });
    await teacher.goto(`/${OTHER_SLUG}`);
    await expect(teacher.getByText('Pilates ajeno').first()).toBeVisible();
    await reserveAndPay(teacher);
    // The class is booked right away (pending the other teacher's confirmation of the payment).
    await expect(teacher.getByText(/Pendiente: el comercio/).first()).toBeVisible();
  });

  await test.step('su propio comercio: vista previa sin Reservar y fuera de Explorar', async () => {
    await teacher.goto(`/e2e-dual-${RUN_ID}`);
    await expect(teacher.getByText(/Así te ven tus (alumnos|clientes)/)).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Reservar' })).toHaveCount(0);
    await teacher.goto('/explorar');
    // Explorar pages 20 shops ordered by name: search so a crowded local DB doesn't hide ours.
    await teacher.getByLabel('Buscar comercio').fill(RUN_ID);
    await expect(teacher.getByText(`Otro ${RUN_ID}`).first()).toBeVisible();
    await expect(teacher.getByText(`Dual ${RUN_ID}`)).toHaveCount(0);
  });

  await test.step('el otro profe ve la reserva pendiente en el globito de Mi comercio', async () => {
    await otherTeacher.goto('/comercio');
    await expect(otherTeacher.getByRole('tab', { name: 'Mi comercio, 1 pendiente' })).toBeVisible();
    // Al abrir el grupo, el ítem Solicitudes dice dónde está lo pendiente.
    await otherTeacher.getByRole('tab', { name: 'Mi comercio, 1 pendiente' }).click();
    await expect(otherTeacher.getByRole('tab', { name: 'Solicitudes, 1 pendiente' })).toBeVisible();
  });

  await test.step('la Agenda junta lo que doy y lo que tomo, y se filtra', async () => {
    await teacher.goto('/');
    // Both classes are three days ahead: they can fall in this week or the next one.
    await expect(teacher.getByRole('button', { name: 'Hoy' })).toBeVisible();
    const mine = teacher.getByRole('button', { name: /^Mi clase/ });
    if (!(await mine.isVisible())) {
      await teacher.getByRole('button', { name: 'Semana siguiente' }).click();
    }
    const taken = teacher.getByRole('button', { name: /^Pilates ajeno.*Pendiente/ });
    await expect(mine).toBeVisible();
    await expect(taken).toBeVisible();
    const pickFilter = async (option: string) => {
      await teacher.getByRole('button', { name: /^Qué reservas ver/ }).click();
      await teacher.getByRole('option', { name: option }).click();
    };
    await teacher.getByRole('button', { name: /^Qué reservas ver/ }).click();
    await expect(teacher.getByRole('option', { name: 'Todas' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await teacher.keyboard.press('Escape');
    await expect(teacher.getByRole('option', { name: 'Doy' })).toHaveCount(0);
    await pickFilter('Tomo');
    await expect(teacher.getByRole('option', { name: 'Doy' })).toHaveCount(0);
    await expect(mine).toHaveCount(0);
    await expect(taken).toBeVisible();
    await pickFilter('Doy');
    await expect(taken).toHaveCount(0);
    await expect(mine).toBeVisible();
    await pickFilter('Todas');
  });

  await test.step('una sola barra: Agenda y Mi comercio sin cambiar de lado', async () => {
    await teacher.goto('/');
    await expect(teacher.getByRole('tab', { name: 'Agenda' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(teacher.getByRole('tab', { name: 'Mis turnos' })).toHaveCount(0);
    // Saved links to the old screen land on the Agenda.
    await teacher.goto('/alumno/turnos');
    await expect(teacher.getByRole('tab', { name: 'Agenda' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(teacher).not.toHaveURL(/\/alumno\/turnos$/);
    await openBusinessSection(teacher, 'Solicitudes');
    await expect(teacher).toHaveURL(/\/comercio\/solicitudes$/);
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByRole('button', { name: 'Crear mi comercio' })).toHaveCount(0);
    await expect(teacher.getByRole('tab', { name: 'Mis clases' })).toHaveCount(0);
    await teacher.goto('/profe/perfil');
    await expect(teacher).toHaveURL(/\/perfil$/);
    // The old business addresses never dead-end: a cold load lands on the business Agenda
    // (the gate sends every deep link but Perfil/Ajustes home), not on a missing page.
    await teacher.goto('/profe/solicitudes');
    await expect(teacher).toHaveURL(/\/comercio$/);
    await teacher.goto('/profe');
    await expect(teacher).toHaveURL(/\/comercio$/);
  });

  await test.step('Ajustes está en la barra y no enlaza de vuelta a Perfil', async () => {
    await teacher.goto('/');
    const settings = teacher.getByRole('tab', { name: 'Ajustes' });
    await settings.click();
    await expect(teacher).toHaveURL(/\/ajustes$/);
    await expect(settings).toHaveAttribute('aria-selected', 'true');
    await expect(teacher.getByRole('link', { name: 'Ir a Perfil' })).toHaveCount(0);
    // Wide window: Ajustes is in the side rail, so Perfil has no gear.
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByRole('button', { name: 'Ajustes' })).toHaveCount(0);
    // Phone: the gear in Perfil is the only way into Ajustes.
    await teacher.setViewportSize({ width: 390, height: 844 });
    await teacher.getByRole('button', { name: 'Ajustes' }).click();
    await expect(teacher).toHaveURL(/\/ajustes$/);
    await teacher.setViewportSize({ width: 1280, height: 800 });
  });

  await test.step('el logo de Gumi arriba de la barra lateral lleva a la Agenda', async () => {
    await teacher.getByRole('tab', { name: 'Ajustes' }).click();
    await teacher.getByRole('link', { name: 'Gumi', exact: true }).click();
    await expect(teacher).toHaveURL(/\/comercio$/);
  });

  await test.step('cerrar sesión vive solo en Perfil, y el nombre se edita ahí', async () => {
    await teacher.goto('/');
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByLabel('Nombre y apellido', { exact: true })).toHaveCount(0);
    await teacher.getByRole('button', { name: 'Editar nombre y apellido' }).click();
    await teacher.getByLabel('Nombre y apellido', { exact: true }).fill('Dual Renombrada');
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByText('Guardamos tu nombre.').first()).toBeVisible();
    await teacher.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(teacher.getByRole('tab', { name: 'Perfil' })).toHaveCount(0);
  });
});
