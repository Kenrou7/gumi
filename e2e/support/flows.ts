import { expect, type Locator, type Page } from '@playwright/test';

import { spokenDayInDays, weekdayLabelInDays } from './dates';
import { adminClient } from './users';

/**
 * Shared UI steps. Locate things by role and accessible name (buttons, tabs, fields),
 * never by section titles: a redesign of the headings must not break the flow.
 */

/** Sign-up's name and terms; the answer to "¿tomar o dar clases?" is up to the caller. */
export async function fillOnboarding(page: Page, fullName: string) {
  await page.goto('/');
  await page.getByLabel('Nombre y apellido').fill(fullName);
  await page.getByRole('checkbox').click();
}

/** Signs up as someone who comes to take classes (the usual path) and waits for the tabs. */
export async function onboard(page: Page, fullName: string) {
  await fillOnboarding(page, fullName);
  await page.getByRole('button', { name: 'Tomar clases' }).click();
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

/**
 * `address` fills the address step; with `pickSuggestion` it also picks the first suggestion
 * (the page needs a faked geocoder, see support/geocoder.ts).
 */
export async function createBusiness(
  page: Page,
  business: {
    name: string;
    slug: string;
    address?: string;
    pickSuggestion?: boolean;
    /** 'default' keeps the new shop's own words (turnos, clientes). */
    words?: 'default';
    /** How the shop takes bookings; 'fixed' (horarios fijos) is what the form preselects. */
    bookingMode?: 'free';
    /** The premium trial offered right after creating: 'start' accepts it, otherwise "Ahora no". */
    trial?: 'start';
  },
) {
  // Everyone starts as a student; the teacher area opens after creating a business.
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Crear mi comercio' }).click();
  await page.getByLabel('Nombre del comercio').fill(business.name);
  await page.getByLabel('Tu link').fill(business.slug);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  if (business.address) {
    await page.getByLabel('Dirección').fill(business.address);
    if (business.pickSuggestion) {
      await page.getByRole('option', { name: /^Usar la dirección / }).click();
      await expect(page.getByText('Ubicación confirmada.')).toBeVisible();
      await expect(page.getByLabel('Mapa de la dirección elegida')).toBeVisible();
    }
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
  if (business.bookingMode === 'free') {
    await page.getByRole('radio', { name: /^Horas libres/ }).click();
  }
  await confirmHealthPledge(page);
  await page.getByRole('button', { name: 'Crear comercio' }).click();
  if (business.trial === 'start') {
    await page.getByRole('button', { name: 'Probar 14 días gratis' }).click();
  } else {
    await skipTrialOffer(page);
  }
  if (business.words !== 'default') await useClassWords(page, business.slug);
}

/**
 * A new shop speaks of "turnos" and "clientes"; the specs were written for "clases" and
 * "alumnos", so they start from those (vocabulary.spec.ts covers the defaults and the change).
 */
async function useClassWords(page: Page, slug: string) {
  const admin = adminClient();
  await expect
    .poll(async () => {
      const { data } = await admin
        .from('business')
        .update({
          bookable_singular: 'clase',
          bookable_plural: 'clases',
          bookable_gender: 'f',
          booker_singular: 'alumno',
          booker_plural: 'alumnos',
          booker_gender: 'm',
        })
        .eq('slug', slug)
        .select('id');
      return data?.length ?? 0;
    })
    .toBe(1);
  // The pages already open read the words before this change.
  await page.reload();
}

/** Creating a shop offers the 14-day premium trial once; most flows answer "Ahora no". */
export async function skipTrialOffer(page: Page) {
  await page.getByRole('button', { name: 'Ahora no' }).click();
}

/** The owner's mandatory "no voy a pedir ni cargar datos de salud" box. */
export async function confirmHealthPledge(page: Page) {
  await page.getByRole('checkbox', { name: /datos de salud de mis clientes/ }).click();
}

type SlotInput = { title: string; daysAhead: number };

/** Picks the day `days` from now in a date field's month grid (moves to the next month if needed). */
export async function pickDay(page: Page, fieldLabel: string, days: number) {
  await page.getByRole('button', { name: fieldLabel, exact: true }).click();
  const day = page.getByRole('button', { name: spokenDayInDays(days), exact: true });
  if (!(await day.isVisible())) await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await day.click();
}

/** Opens the "Días cerrados" modal of the agenda: an icon on wide screens, the "⋮" menu on phones. */
export async function openClosedDays(page: Page) {
  const direct = page.getByRole('button', { name: 'Días cerrados', exact: true });
  if (!(await direct.isVisible())) {
    await page.getByRole('button', { name: 'Más opciones de la agenda' }).click();
  }
  await direct.click();
}

export async function addSlot(page: Page, slot: SlotInput) {
  // Clicking the action (the first click also waits for the schedule to be ready).
  await page.getByRole('button', { name: 'Agregar horario' }).first().click();
  await fillNewSlot(page, slot);
}

/** Fills and saves the "Nuevo horario" form, already open (from the button or a link). */
export async function fillNewSlot(page: Page, slot: SlotInput) {
  await page.getByRole('radio', { name: weekdayLabelInDays(slot.daysAhead) }).click();
  await page.getByLabel('Nombre del horario').fill(slot.title);
  await page.getByLabel('Hora de inicio').fill('10:00');
  await page.getByRole('button', { name: 'Guardar horario' }).click();
  // The previous slot's toast may still be on screen: check the newest one.
  await expect(page.getByText('Agregamos el horario.').last()).toBeVisible();
}

/**
 * Books the next free class of an open shop as a student without credits: picks it, goes through
 * the summary and gets to "how to pay". The booking stays pending until the teacher confirms.
 */
export async function reserveAndPay(page: Page) {
  await page.getByRole('button', { name: 'Reservar' }).first().click();
  await page.getByRole('button', { name: 'Revisar mi reserva' }).click();
  // Nothing is preselected: pick the first option (the cheapest) by hand.
  await page.getByRole('radio').first().click();
  await page.getByRole('button', { name: 'Confirmar y ver cómo pagar' }).click();
  await expect(page.getByRole('button', { name: 'Avisar que pagué' })).toBeVisible();
  await page.getByRole('button', { name: 'Volver a las clases' }).click();
}

/**
 * Opens the shop for bookings: a price per class plus how to get paid. Without both, the shop
 * is not in Explorar and its page only says reservations are not open yet.
 */
export async function openBookings(page: Page, alias = 'gumi.e2e') {
  await openBusinessSection(page, 'Datos del comercio');
  await page.getByLabel(/^Precio por \S+ suelt[oa] \(en pesos\)$/).fill('30000');
  await page.getByRole('button', { name: /^Guardar precio de/ }).click();
  await expect(page.getByText(/^Guardamos el precio de/)).toBeVisible();
  await savePaymentInfo(page, alias);
}

/** "Cómo te pagan": opens its pencil, fills the three required fields and accepts. */
export async function savePaymentInfo(page: Page, alias: string, holder = 'Profe E2E') {
  await page.getByRole('button', { name: 'Editar cómo te pagan' }).click();
  await page.getByLabel('Alias o CBU/CVU').fill(alias);
  await page.getByLabel('Titular de la cuenta').fill(holder);
  await page.getByLabel('Celular de WhatsApp para comprobantes').fill('11 5555-1234');
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByText('Guardamos cómo te pagan.')).toBeVisible();
}

/** "Datos del comercio": sets the address from a suggestion (needs a faked geocoder) and saves. */
export async function pickBusinessAddress(page: Page, address: string) {
  await page.getByRole('button', { name: 'Editar datos del comercio' }).click();
  await page.getByLabel('Dirección').fill(address);
  await page.getByRole('option', { name: new RegExp(`^Usar la dirección ${address}`) }).click();
  await expect(page.getByText('Ubicación confirmada.')).toBeVisible();
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByText('Guardamos los cambios.')).toBeVisible();
}

export type ImageFile = { name: string; mimeType: string; buffer: Buffer };

/**
 * Picks a file for an editable picture (logo, profile photo) and waits until it is saved.
 * `trigger` is what opens the file chooser: the empty picture, or "Cambiar" in its menu.
 * `saved.label` is the picture's name once it has one.
 */
export async function chooseImage(
  page: Page,
  trigger: () => Promise<void>,
  file: ImageFile,
  saved: { label: string; toast: string },
) {
  const chooser = page.waitForEvent('filechooser');
  await trigger();
  await (await chooser).setFiles(file);
  // The toast of an earlier upload can still be on screen: the picture stops being busy only
  // when this one is saved (and it can't be tapped until then).
  const picture = page.getByRole('button', { name: saved.label, exact: true });
  await expect(picture).toBeVisible();
  await expect(picture).not.toHaveAttribute('aria-busy', 'true');
  await expect(page.getByText(saved.toast).first()).toBeVisible();
}

/**
 * The list shows one week and keeps the last one on screen while the next loads: on each week,
 * give the target time to show up before moving on.
 */
export async function findInWeeks(page: Page, target: Locator): Promise<Locator> {
  const heading = page.getByRole('heading', { name: /^Semana del / });
  for (let week = 0; week < 3; week += 1) {
    try {
      await expect(target).toBeVisible({ timeout: 4_000 });
      return target;
    } catch {
      const shown = (await heading.textContent()) ?? '';
      await page.getByRole('button', { name: 'Semana siguiente' }).click();
      await expect(heading).not.toHaveText(shown);
    }
  }
  await expect(target).toBeVisible();
  return target;
}
