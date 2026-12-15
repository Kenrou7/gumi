import { test } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { expectFitsAllWidths, openTab } from './support/overflow';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `resp-${RUN_ID}`;
// Long on purpose: names and titles that don't fit must wrap, not push the page sideways.
const BUSINESS_NAME = `Estudio de Yoga y Movimiento Consciente de la Zona Norte ${RUN_ID}`;
const CLASS_TITLE = 'Hatha yoga integral para principiantes y personas mayores';

test('las pantallas principales no desbordan en celular, tablet ni escritorio', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('profe: pantallas con comercio y clases', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe'), '/');
    await onboard(teacher, 'Profe con un nombre bastante largo Responsive');
    await createBusiness(teacher, { name: BUSINESS_NAME, slug: SLUG });
    await addSlot(teacher, { title: CLASS_TITLE, daysAhead: 1 });
    await addSlot(teacher, { title: 'Pilates', daysAhead: 2 });
    const teacherTabs = [
      ['Agenda', 'Agenda'],
      ['Mis turnos', 'Mis turnos'],
      ['Comercios', 'Comercios'],
      ['Solicitudes', 'Solicitudes'],
      ['Alumnos', 'Alumnos'],
      ['Datos del comercio', 'Datos del comercio'],
      ['Perfil', 'Perfil'],
    ] as const;
    for (const [tab, title] of teacherTabs) {
      await openTab(teacher, tab, title);
      await expectFitsAllWidths(teacher, `profe · ${tab}`);
    }
  });

  await test.step('alumno: reserva y recorre sus pantallas', async () => {
    await signInAsNewUser(student, uniqueEmail('alumno'), '/');
    await onboard(student, 'Alumno Responsive');
    await student.goto(`/${SLUG}`);
    await student.getByRole('button', { name: 'Reservar' }).first().click();
    await expectFitsAllWidths(student, 'alumno · página del comercio');
    const studentTabs = [
      ['Clases', BUSINESS_NAME],
      ['Mis turnos', 'Mis turnos'],
      ['Comercios', 'Comercios'],
      ['Perfil', 'Perfil'],
    ] as const;
    for (const [tab, title] of studentTabs) {
      await openTab(student, tab, title);
      await expectFitsAllWidths(student, `alumno · ${tab}`);
    }
  });

  await test.step('público: sin sesión', async () => {
    const visitor = await (await browser.newContext()).newPage();
    for (const path of ['/ingresar', `/${SLUG}`, '/explorar', '/terminos', '/privacidad']) {
      await visitor.goto(path, { waitUntil: 'networkidle' });
      await expectFitsAllWidths(visitor, `público · ${path}`);
    }
  });
});
