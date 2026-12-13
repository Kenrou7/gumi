import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const OTHER_SLUG = `e2e-otro-${RUN_ID}`;

test('un profe abre el link de otro comercio, ve sus clases y cambia entre Mi comercio y Mis clases', async ({
  browser,
}) => {
  const otherTeacher = await (await browser.newContext()).newPage();
  const teacher = await (await browser.newContext()).newPage();

  await test.step('otro profe publica un comercio con una clase', async () => {
    await signInAsNewUser(otherTeacher, uniqueEmail('otro'), '/');
    await onboard(otherTeacher, 'Otro Profe');
    await createBusiness(otherTeacher, { name: `Otro ${RUN_ID}`, slug: OTHER_SLUG });
    await addSlot(otherTeacher, { title: 'Pilates ajeno', daysAhead: 3 });
  });

  await test.step('nuestro profe tiene su comercio y abre el link ajeno como alumno', async () => {
    await signInAsNewUser(teacher, uniqueEmail('dual'), '/');
    await onboard(teacher, 'Profe Dual');
    await createBusiness(teacher, { name: `Dual ${RUN_ID}`, slug: `e2e-dual-${RUN_ID}` });
    await teacher.goto(`/${OTHER_SLUG}`);
    await expect(teacher.getByText('Pilates ajeno').first()).toBeVisible();
    await teacher.getByRole('button', { name: 'Reservar' }).first().click();
    // Without prices the class is booked right away (pending the other teacher's confirmation).
    await expect(teacher.getByText(/Pendiente: tu profe/).first()).toBeVisible();
  });

  await test.step('su propio comercio: vista previa sin Reservar y fuera de Explorar', async () => {
    await teacher.goto(`/e2e-dual-${RUN_ID}`);
    await expect(teacher.getByText('Así te ven tus alumnos')).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Reservar' })).toHaveCount(0);
    await teacher.goto('/explorar');
    // Explorar pages 20 shops ordered by name: search so a crowded local DB doesn't hide ours.
    await teacher.getByLabel('Buscar comercio').fill(RUN_ID);
    await expect(teacher.getByText(`Otro ${RUN_ID}`).first()).toBeVisible();
    await expect(teacher.getByText(`Dual ${RUN_ID}`)).toHaveCount(0);
  });

  await test.step('cambia a Mis clases, la elección se recuerda y vuelve a Mi comercio', async () => {
    await teacher.goto('/');
    await teacher.getByRole('tab', { name: /Comercio$/ }).click();
    await teacher.getByRole('tab', { name: 'Mis clases' }).click();
    await expect(teacher.getByRole('tab', { name: 'Mis turnos' })).toBeVisible();
    await teacher.reload();
    await expect(teacher.getByRole('tab', { name: 'Mis turnos' })).toBeVisible();
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByRole('button', { name: 'Crear mi comercio' })).toHaveCount(0);
    await teacher.getByRole('tab', { name: 'Mi comercio' }).click();
    await expect(teacher.getByRole('tab', { name: 'Solicitudes' })).toBeVisible();
  });

  await test.step('cambiar de lado desde Perfil no saca de Perfil y la barra sigue completa', async () => {
    await teacher.goto('/');
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await teacher.getByRole('tab', { name: 'Mis clases' }).click();
    await expect(teacher).toHaveURL(/\/perfil$/);
    await expect(teacher.getByRole('tab', { name: 'Mis turnos' })).toBeVisible();
    await expect(teacher.getByRole('tab', { name: 'Perfil' })).toBeVisible();
    await expect(teacher.getByRole('tab', { name: 'Explorar' })).toBeVisible();
    await teacher.getByRole('tab', { name: 'Mi comercio' }).click();
    await expect(teacher).toHaveURL(/\/perfil$/);
    await expect(teacher.getByRole('tab', { name: 'Solicitudes' })).toBeVisible();
    await expect(teacher.getByRole('tab', { name: /Comercio$/ })).toBeVisible();
    await teacher.goto('/profe/perfil');
    await expect(teacher).toHaveURL(/\/perfil$/);
  });

  await test.step('Ajustes se abre desde Perfil, no saca la barra y vuelve a Perfil', async () => {
    await teacher.goto('/');
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await teacher.getByRole('link', { name: 'Ajustes de la app' }).click();
    await expect(teacher).toHaveURL(/\/ajustes$/);
    await expect(teacher.getByRole('tab', { name: 'Perfil' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await teacher.getByRole('link', { name: 'Ir a Perfil' }).click();
    await expect(teacher).toHaveURL(/\/perfil$/);
  });

  await test.step('cerrar sesión vive solo en Perfil, y el nombre se edita ahí', async () => {
    await teacher.goto('/');
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByLabel('Nombre y apellido')).toHaveCount(0);
    await teacher.getByRole('button', { name: 'Editar nombre y apellido' }).click();
    await teacher.getByLabel('Nombre y apellido').fill('Dual Renombrada');
    await teacher.getByRole('button', { name: 'Guardar nombre' }).click();
    await expect(teacher.getByText('Guardamos tu nombre.').first()).toBeVisible();
    await teacher.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(teacher.getByRole('tab', { name: 'Perfil' })).toHaveCount(0);
  });
});
