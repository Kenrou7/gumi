import { expect, test } from '@playwright/test';

import { addSlot, createBusiness, onboard, openBookings, reserveAndPay } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-mis-${RUN_ID}`;
const NAME = `Mis Comercios ${RUN_ID}`;

test('el alumno ve sus comercios en Perfil, mira sus movimientos y deja el comercio', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('un profe publica un comercio con una clase', async () => {
    await signInAsNewUser(teacher, uniqueEmail('prof'), '/');
    await onboard(teacher, 'Profe Comercios');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga mis comercios', daysAhead: 3 });
    await openBookings(teacher);
  });

  await test.step('la alumna reserva (queda pendiente y se suma al comercio)', async () => {
    await signInAsNewUser(student, uniqueEmail('alu'), '/');
    await onboard(student, 'Alumna Comercios');
    await student.goto(`/${SLUG}`);
    await reserveAndPay(student);
    await expect(student.getByText(/Pendiente: el comercio/).first()).toBeVisible();
  });

  await test.step('Comercios abre en Mis comercios y lista el comercio con sus créditos y el link', async () => {
    await student.getByRole('tab', { name: 'Comercios' }).click();
    await expect(student.getByRole('radio', { name: 'Mis comercios' })).toBeChecked();
    await expect(student.getByText(NAME).first()).toBeVisible();
    // The search narrows this list too.
    await student.getByLabel('Buscar comercio').fill('zzz-no-existe');
    await expect(student.getByText('No encontramos comercios')).toBeVisible();
    await student.getByLabel('Buscar comercio').fill(RUN_ID);
    await expect(student.getByText(NAME).first()).toBeVisible();
    await expect(student.getByText('Sin créditos')).toBeVisible();
    await expect(student.getByRole('link', { name: new RegExp(NAME) })).toBeVisible();
  });

  await test.step('el orden por defecto es por créditos y se puede cambiar e invertir', async () => {
    await expect(student.getByRole('radio', { name: 'Créditos' })).toBeChecked();
    await expect(
      student.getByRole('button', { name: /^Orden: más créditos primero/ }),
    ).toBeVisible();
    await student.getByRole('radio', { name: 'Nombre' }).click();
    await expect(student.getByRole('radio', { name: 'Nombre' })).toBeChecked();
    await student.getByRole('button', { name: /^Orden: de la A a la Z/ }).click();
    await expect(student.getByRole('button', { name: /^Orden: de la Z a la A/ })).toBeVisible();
    await expect(student.getByRole('link', { name: new RegExp(NAME) })).toBeVisible();
    await student.getByRole('radio', { name: 'Créditos' }).click();
  });

  await test.step('tocar el nombre abre la página del comercio', async () => {
    await student.getByRole('link', { name: new RegExp(NAME) }).click();
    await expect(student).toHaveURL(new RegExp(`/${SLUG}$`));
    await student.goBack();
    await expect(student.getByRole('link', { name: new RegExp(NAME) })).toBeVisible();
  });

  const more = student.getByRole('button', { name: `Más opciones de ${NAME}` });

  await test.step('el menú ⋮ abre los movimientos en una hoja que se cierra (sin movimientos todavía)', async () => {
    await more.click();
    await student.getByRole('button', { name: 'Ver movimientos' }).click();
    await expect(student.getByText('Todavía no hay movimientos.')).toBeVisible();
    await student.getByRole('button', { name: 'Cerrar' }).last().click();
    await expect(student.getByText('Todavía no hay movimientos.')).toHaveCount(0);
  });

  await test.step('dejar el comercio: "No, quedarme" descarta; confirmar lo borra de la lista', async () => {
    await more.click();
    await student.getByRole('button', { name: 'Dejar este comercio' }).click();
    await expect(student.getByText(/Se cancela tu reserva futura/)).toBeVisible();
    await student.getByRole('button', { name: 'No, quedarme' }).click();
    await expect(more).toBeVisible();

    await more.click();
    await student.getByRole('button', { name: 'Dejar este comercio' }).click();
    await student.getByRole('button', { name: 'Sí, dejar' }).click();
    await expect(student.getByText(`Dejaste ${NAME}.`).first()).toBeVisible();
    await expect(more).toHaveCount(0);
  });
});
