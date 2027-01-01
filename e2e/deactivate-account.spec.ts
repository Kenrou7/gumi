import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings, reserveAndPay } from './support/flows';
import { signInAgain, signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-pausa-${RUN_ID}`;
const NAME = `Pausa ${RUN_ID}`;

test('desactivar la cuenta cancela reservas, cierra la sesión y se puede reactivar', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const studentEmail = uniqueEmail('pausa');
  const student = await (await browser.newContext()).newPage();

  await test.step('un profe publica un comercio con una clase', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Pausa');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga pausa', daysAhead: 3 });
    await openBookings(teacher);
  });

  await test.step('la profe no puede desactivarse: se le explica y el link lleva a pausar el comercio', async () => {
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    const blocked = teacher.getByText(
      /Para desactivar tu cuenta primero tenés que pausar tu comercio/,
    );
    await expect(blocked.filter({ visible: true })).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Desactivar mi cuenta' })).toHaveCount(0);
    await teacher.getByRole('link', { name: 'Ir a Datos del comercio' }).first().click();
    await expect(teacher.getByRole('button', { name: 'Pausar comercio' })).toBeVisible();
  });

  await test.step('la alumna reserva', async () => {
    await signInAsNewUser(student, studentEmail, '/');
    await onboard(student, 'Alumna Pausa');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await expect(student.getByText(/Pendiente: el comercio/).first()).toBeVisible();
  });

  await test.step('desactivar avisa antes; "No, quedarme" descarta', async () => {
    await student.getByRole('tab', { name: 'Perfil' }).click();
    await student.getByRole('button', { name: 'Desactivar mi cuenta' }).click();
    await expect(student.getByText(/Se cancela tu reserva futura/)).toBeVisible();
    await expect(student.getByText(/oculta para los comercios donde te sumaste/)).toBeVisible();
    await student.getByRole('button', { name: 'No, quedarme' }).click();
    await expect(student.getByRole('button', { name: 'Desactivar mi cuenta' })).toBeVisible();
  });

  await test.step('confirmar cierra la sesión', async () => {
    await student.getByRole('button', { name: 'Desactivar mi cuenta' }).click();
    await student.getByRole('button', { name: 'Sí, desactivar' }).click();
    await expect(student.getByRole('button', { name: 'Ingresar' })).toBeVisible();
  });

  await test.step('al volver a entrar ofrece reactivar', async () => {
    const again = await (await browser.newContext()).newPage();
    await signInAgain(again, studentEmail, '/');
    await expect(again.getByText('Tu cuenta está desactivada')).toBeVisible();
    await again.getByRole('button', { name: 'Reactivar mi cuenta' }).click();
    await again.getByRole('tab', { name: 'Perfil' }).click();
    // Perfil shows the reactivated account (it used to check the shop name, which only matched
    // because the old Clases tab still sat under it).
    await expect(again.getByRole('button', { name: 'Editar nombre y apellido' })).toBeVisible();
    await expect(again.getByRole('button', { name: 'Desactivar mi cuenta' })).toBeVisible();
  });

  await test.step('pausado el comercio, la profe ya puede desactivar su cuenta; reactivarlo la vuelve a trabar', async () => {
    await teacher.getByRole('button', { name: 'Pausar comercio' }).click();
    await teacher.getByRole('button', { name: 'Sí, pausar' }).click();
    await expect(teacher.getByRole('button', { name: 'Reactivar comercio' })).toBeVisible();
    await teacher.getByRole('tab', { name: 'Perfil' }).click();
    await expect(teacher.getByRole('button', { name: 'Desactivar mi cuenta' })).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'Eliminar mi cuenta' })).toBeVisible();
  });
});
