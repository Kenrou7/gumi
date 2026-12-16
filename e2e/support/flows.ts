import { expect, type Page } from '@playwright/test';

import { weekdayLabelInDays } from './dates';

/**
 * Shared UI steps. Locate things by role and accessible name (buttons, tabs, fields),
 * never by section titles: a redesign of the headings must not break the flow.
 */

export async function onboard(page: Page, fullName: string) {
  await page.goto('/');
  await page.getByLabel('Nombre y apellido').fill(fullName);
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  // The tabs show up once the profile is saved. Navigating before that aborts the save and
  // leaves the user half-onboarded (Metro's slow pages used to hide this race).
  await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();
}

/** The screens grouped under "Mi comercio" in the teacher's bar. */
export const BUSINESS_SECTIONS = ['Solicitudes', 'Alumnos', 'Datos del comercio'] as const;
export type BusinessSection = (typeof BUSINESS_SECTIONS)[number];

/**
 * Opens a screen of "Mi comercio": the group unfolds on the side rail and opens a sheet on
 * phones, so open it first unless it already shows its items.
 */
export async function openBusinessSection(page: Page, section: BusinessSection) {
  const group = page.getByRole('tab', { name: /^Mi comercio/ });
  // The name may carry the pending count ("Solicitudes, 2 pendientes").
  const item = page.getByRole('tab', { name: new RegExp(`^${section}(,|$)`) });
  // Right after a load the app may still move to the home screen, folding the group between
  // reading it and clicking: retry the pair until the item is really clicked.
  await expect(async () => {
    if ((await group.getAttribute('aria-expanded')) !== 'true') await group.click();
    await item.click({ timeout: 2_000 });
  }).toPass();
}

export async function createBusiness(page: Page, business: { name: string; slug: string }) {
  // Everyone starts as a student; the teacher area opens after creating a business.
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Crear mi comercio' }).click();
  await page.getByLabel('Nombre del comercio').fill(business.name);
  await page.getByLabel('Tu link').fill(business.slug);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.getByRole('button', { name: 'Crear comercio' }).click();
}

export async function addSlot(page: Page, slot: { title: string; daysAhead: number }) {
  // Clicking the action (the first click also waits for the schedule to be ready).
  await page.getByRole('button', { name: 'Agregar horario' }).first().click();
  await page.getByRole('radio', { name: weekdayLabelInDays(slot.daysAhead) }).click();
  await page.getByLabel('Nombre de la clase').fill(slot.title);
  await page.getByLabel('Hora de inicio').fill('10:00');
  await page.getByRole('button', { name: 'Guardar horario' }).click();
  // The previous slot's toast may still be on screen: check the newest one.
  await expect(page.getByText('Agregamos el horario.').last()).toBeVisible();
}
