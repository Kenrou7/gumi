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
const SLUG = `e2e-pausado-${RUN_ID}`;
const NAME = `Pausado ${RUN_ID}`;

test('un comercio pausado no aparece en Mis comercios, el link dice "pausado" y al reactivar vuelve', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('un profe publica un comercio y una alumna se suma reservando', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Pausado');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga pausado', daysAhead: 3 });
    await openBookings(teacher);

    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Pausada');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await expect(student.getByText(/Pendiente: el comercio/).first()).toBeVisible();
    await student.getByRole('tab', { name: 'Comercios' }).click();
    await expect(student.getByText(NAME).first()).toBeVisible();
  });

  await test.step('la profe pausa el comercio y lo sigue viendo desde Datos del comercio', async () => {
    await openBusinessSection(teacher, 'Datos del comercio');
    await teacher.getByRole('button', { name: 'Pausar comercio' }).click();
    await teacher.getByRole('button', { name: 'Sí, pausar' }).click();
    await expect(teacher.getByRole('button', { name: 'Reactivar comercio' })).toBeVisible();
  });

  await test.step('la alumna ya no lo ve en Mis comercios', async () => {
    await student.reload();
    await student.getByRole('tab', { name: 'Comercios' }).click();
    // Without any shop left, Comercios opens on Explorar: look at "Mis comercios" on purpose.
    await student.getByRole('radio', { name: 'Mis comercios' }).click();
    await expect(student.getByRole('radio', { name: 'Mis comercios' })).toBeChecked();
    await expect(student.getByText(NAME)).toHaveCount(0);
  });

  await test.step('el link directo dice que está pausado y ofrece ir a Explorar', async () => {
    await student.goto(`/${SLUG}`);
    await expect(student.getByText('Este comercio está pausado por ahora')).toBeVisible();
    await expect(student.getByText(NAME)).toHaveCount(0);
    await student.getByRole('button', { name: 'Explorar comercios' }).click();
    await expect(student).toHaveURL(/\/explorar/);
  });

  await test.step('al reactivar, vuelve a Mis comercios', async () => {
    await teacher.getByRole('button', { name: 'Reactivar comercio' }).click();
    await expect(teacher.getByRole('button', { name: 'Pausar comercio' })).toBeVisible();
    await student.goto('/');
    await student.getByRole('tab', { name: 'Comercios' }).click();
    await expect(student.getByText(NAME).first()).toBeVisible();
  });
});
