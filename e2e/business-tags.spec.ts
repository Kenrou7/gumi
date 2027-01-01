import { expect, test } from '@playwright/test';

import {
  addSlot,
  createBusiness,
  onboard,
  openBookings,
  openBusinessSection,
} from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-etiquetas-${RUN_ID}`;
const NAME = `Estudio Etiquetas ${RUN_ID}`;
const TAG = `torno ${RUN_ID}`;
const TAG_LABEL = `Torno ${RUN_ID}`;
const LINK_NAME = `Ver comercios con la etiqueta ${TAG_LABEL}`;

test('etiquetas: el profe las pone y la alumna filtra por una en Explorar', async ({ browser }) => {
  test.setTimeout(240_000);

  const teacher = await (await browser.newContext()).newPage();
  await signInAsNewUser(teacher, uniqueEmail('profe'), '/');
  await onboard(teacher, 'Profe Etiquetas');
  await createBusiness(teacher, { name: NAME, slug: SLUG });
  await addSlot(teacher, { title: `Alfarería ${RUN_ID}`, daysAhead: 3 });
  await openBookings(teacher);
  await openBusinessSection(teacher, 'Datos del comercio');

  await test.step('el profe agrega etiquetas; se guardan normalizadas y sin repetir', async () => {
    await expect(teacher.getByText('Todavía no tenés etiquetas.')).toBeVisible();
    await teacher.getByRole('button', { name: 'Editar las etiquetas del comercio' }).click();
    await teacher.getByLabel('Nueva etiqueta').fill(`  ${TAG.toUpperCase()} `);
    await teacher.getByRole('button', { name: 'Agregar', exact: true }).click();
    await teacher.getByLabel('Nueva etiqueta').fill(TAG);
    await teacher.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(teacher.getByText('Ya tenés esa etiqueta.')).toBeVisible();
    await teacher.getByLabel('Nueva etiqueta').fill('niños');
    await teacher.getByRole('button', { name: 'Agregar', exact: true }).click();
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByText('Guardamos las etiquetas.')).toBeVisible();
    await expect(teacher.getByLabel(`Etiquetas: niños, ${TAG}`)).toBeVisible();
  });

  await test.step('con 3 letras se sugieren las que ya existen y se agregan con un toque', async () => {
    await teacher.getByRole('button', { name: 'Editar las etiquetas del comercio' }).click();
    const suggestion = teacher.getByRole('button', { name: 'Agregar la etiqueta alfarería' });
    await teacher.getByLabel('Nueva etiqueta').fill('al');
    await expect(suggestion).toBeHidden();
    await teacher.getByLabel('Nueva etiqueta').fill('alf');
    await expect(suggestion).toBeVisible();
    await teacher.getByLabel('Nueva etiqueta').fill('zzz');
    await expect(suggestion).toBeHidden();
    await teacher.getByLabel('Nueva etiqueta').fill('alf');
    await suggestion.click();
    await teacher.getByRole('button', { name: 'Quitar la etiqueta alfarería' }).click();
    await teacher.getByRole('button', { name: 'Cancelar' }).click();
  });

  await test.step('el profe quita una etiqueta', async () => {
    await teacher.getByRole('button', { name: 'Editar las etiquetas del comercio' }).click();
    await teacher.getByRole('button', { name: 'Quitar la etiqueta niños' }).click();
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByLabel(`Etiquetas: ${TAG}`)).toBeVisible();
  });

  const student = await (await browser.newContext()).newPage();
  await signInAsNewUser(student, uniqueEmail('alu'), '/');
  await onboard(student, 'Alumna Etiquetas');

  await test.step('la alumna filtra por la etiqueta en Explorar y ve el comercio', async () => {
    await student.getByRole('tab', { name: 'Comercios' }).click();
    await student.getByRole('radio', { name: TAG }).click();
    await expect(student.getByRole('link', { name: new RegExp(NAME) })).toBeVisible();
  });

  await test.step('la página del comercio muestra la etiqueta', async () => {
    await student.getByRole('link', { name: new RegExp(NAME) }).click();
    await expect(student.getByRole('link', { name: LINK_NAME })).toBeVisible();
  });

  await test.step('tocar la etiqueta lleva a Explorar filtrado, con el filtro en el link y forma de sacarlo', async () => {
    await student.getByRole('link', { name: LINK_NAME }).click();
    await expect(student).toHaveURL((url) => url.searchParams.get('etiqueta') === TAG);
    await expect(student.getByRole('link', { name: new RegExp(NAME) })).toBeVisible();
    await student
      .getByRole('button', { name: `Quitar el filtro de la etiqueta ${TAG_LABEL}` })
      .click();
    await expect(student).not.toHaveURL(/etiqueta=/);
  });
});
