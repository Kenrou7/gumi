import { expect, test } from '@playwright/test';

import { createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `e2e-palabras-${RUN_ID}`;

/** Opens "Mi comercio" and one of its screens by the name it has right now. */
async function openSection(page: import('@playwright/test').Page, name: string) {
  const group = page.getByRole('tab', { name: /^Mi comercio/ });
  const item = page.getByRole('tab', { name: new RegExp(`^${name}(,|$)`) });
  await expect(async () => {
    if ((await group.getAttribute('aria-expanded')) !== 'true') await group.click();
    await item.click({ timeout: 2_000 });
  }).toPass();
}

test('un comercio nuevo habla de turnos y clientes; cambiar las palabras llega a precios y a la barra', async ({
  browser,
}) => {
  const teacher = await (await browser.newContext()).newPage();

  await test.step('por defecto: turnos y clientes en precios y en la barra', async () => {
    await signInAsNewUser(teacher, uniqueEmail('palabras'), '/');
    await onboard(teacher, 'Profe Palabras');
    await createBusiness(teacher, { name: `Palabras ${RUN_ID}`, slug: SLUG, words: 'default' });
    await openSection(teacher, 'Clientes');
    await openSection(teacher, 'Datos del comercio');
    await expect(teacher.getByLabel(/^Precio por turno suelto \(en pesos\)$/)).toBeVisible();
  });

  await test.step('lo que se reserva: "Sesiones" para todo el comercio', async () => {
    await teacher.getByRole('button', { name: 'Editar cómo le decís a lo que reservan' }).click();
    await teacher.getByRole('radio', { name: 'Sesiones' }).click();
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await expect(teacher.getByLabel(/^Precio por sesión suelta \(en pesos\)$/)).toBeVisible();
    await expect(teacher.getByLabel(/^Cantidad de sesiones$/)).toHaveCount(0);
  });

  await test.step('quienes reservan: "Pacientes" también cambia la barra', async () => {
    await teacher.getByRole('button', { name: 'Editar cómo les decís a quienes reservan' }).click();
    await teacher.getByRole('radio', { name: 'Pacientes' }).click();
    await teacher.getByRole('button', { name: 'Aceptar' }).click();
    await openSection(teacher, 'Pacientes');
    await expect(teacher.getByRole('heading', { name: 'Pacientes', exact: true })).toBeVisible();
  });

  await test.step('borde: una palabra con números no deja guardar', async () => {
    await openSection(teacher, 'Datos del comercio');
    await teacher.getByRole('button', { name: 'Editar cómo le decís a lo que reservan' }).click();
    await teacher.getByRole('radio', { name: 'Otra…' }).click();
    await teacher.getByLabel('Singular').fill('clase2');
    await expect(teacher.getByText(/Usá solo letras y espacios/)).toBeVisible();
  });
});
