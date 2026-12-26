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
const SLUG = `e2e-baja-${RUN_ID}`;
const NAME = `Baja ${RUN_ID}`;
const STUDENT = `Alumna Baja ${RUN_ID}`;

test('eliminar la cuenta pide escribir ELIMINAR, borra al usuario y el profe ya no la ve', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('un profe publica un comercio con una clase', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Baja');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga baja', daysAhead: 3 });
    await openBookings(teacher);
  });

  await test.step('la profe no puede eliminar su cuenta mientras tenga comercio', async () => {
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    const blocked = teacher.getByText(
      /Para eliminar tu cuenta primero tenés que pausar tu comercio/,
    );
    await expect(blocked.filter({ visible: true })).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Eliminar mi cuenta' })).toHaveCount(0);
  });

  await test.step('la alumna reserva y el profe la ve en Alumnos', async () => {
    await signInAsNewUser(student, uniqueEmail('baja'), '/');
    await onboard(student, STUDENT);
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await expect(student.getByText(/Pendiente: el comercio/).first()).toBeVisible();
    await openBusinessSection(teacher, 'Alumnos');
    await expect(teacher.getByText(STUDENT)).toBeVisible();
  });

  await test.step('eliminar avisa lo que pasa y exige escribir ELIMINAR', async () => {
    await student.getByRole('tab', { name: 'Perfil' }).click();
    await student.getByRole('button', { name: 'Eliminar mi cuenta' }).click();
    await expect(student.getByText(/Los créditos que no usaste se pierden/)).toBeVisible();
    await expect(student.getByText(/Los comercios donde te sumaste siguen viendo/)).toBeVisible();
    await expect(student.getByText(/Se cancela tu reserva futura/)).toBeVisible();
    const confirm = student.getByRole('button', { name: 'Sí, eliminar mi cuenta' });
    await expect(confirm).toBeDisabled();
    await student.getByLabel('Para confirmar, escribí ELIMINAR').fill('ELIMINAR');
    await confirm.click();
    await expect(student.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  });

  await test.step('el profe ya no ve a la alumna ni su reserva', async () => {
    await teacher.reload();
    await openBusinessSection(teacher, 'Alumnos');
    await expect(teacher.getByText(STUDENT)).toHaveCount(0);
  });
});
