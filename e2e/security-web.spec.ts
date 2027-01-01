/// <reference types="node" />
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { SUPABASE_URL } from './support/env';
import { addSlot, createBusiness, onboard, openBookings } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const APP_DIR = join(__dirname, '..', 'src', 'app');
const RUN_ID = Math.random().toString(36).slice(2, 8);

/** Routes anyone may open without a session (everything else under src/app must ask to sign in). */
const PUBLIC_ROUTES = new Set([
  '/',
  '/ingresar',
  '/explorar',
  '/privacidad',
  '/terminos',
  // Disposición 954/2025: los botones de baja y de arrepentimiento no pueden pedir ingresar.
  '/baja',
  '/arrepentimiento',
  '/dev/componentes',
  '/[slug]',
]);

/** URL paths of every screen in src/app, so a new route is covered without touching this file. */
function appRoutes(dir = APP_DIR): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return appRoutes(path);
    if (!/\.tsx$/.test(entry) || entry.startsWith('_')) return [];
    const route = '/' + relative(APP_DIR, path).replace(/\.tsx$/, '');
    return [
      route
        .replace(/\([^)]*\)\//g, '') // route groups are not part of the URL
        .replace(/\/index$/, '')
        .replace(/^$/, '/'),
    ];
  });
}

const privateRoutes = appRoutes().filter((route) => !PUBLIC_ROUTES.has(route));

/** Records every Supabase REST response that came back with rows. */
function trackRowsLeaked(page: Page): string[] {
  const leaks: string[] = [];
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.startsWith(`${SUPABASE_URL}/rest/v1/`) || !res.ok()) return;
    const body = await res.json().catch(() => undefined);
    if (Array.isArray(body) ? body.length > 0 : body && typeof body === 'object') {
      // Public RPCs (explorar, schedule) legitimately return data to visitors.
      if (!/\/rpc\/(get_public_|list_public_|is_slug_available)/.test(url)) leaks.push(url);
    }
  });
  return leaks;
}

test('la lista de rutas privadas sale de src/app y no está vacía', () => {
  expect(privateRoutes.length).toBeGreaterThanOrEqual(6);
  expect(privateRoutes).toContain('/comercio/solicitudes');
  expect(privateRoutes).toContain('/comercio/nuevo');
});

test.describe('sin sesión', () => {
  for (const route of privateRoutes) {
    test(`${route} manda a Ingresar sin pedir datos`, async ({ page }) => {
      const leaks = trackRowsLeaked(page);
      await page.goto(route);
      await expect(
        page.getByRole('button', { name: /Ingresar|Continuar|Recibir|Enviar/ }).first(),
      ).toBeVisible();
      await expect(page).toHaveURL(/\/(ingresar)?(\?.*)?$/);
      expect(leaks).toEqual([]);
    });
  }
  // /dev/componentes en producción: el e2e corre con __DEV__ en true, así que ese redirect
  // se verifica en src/security/staticGuards.test.ts.
});

test.describe('XSS: lo que escribe un profe se muestra como texto', () => {
  const NAME = `<img src=x onerror="window.__xss=1"> ${RUN_ID}`;
  const SLUG = `e2e-xss-${RUN_ID}`;
  const CLASS = '<script>window.__xss=1</script>Yoga';

  test('nombre de comercio y clase con HTML no se ejecutan', async ({ browser }) => {
    const teacher = await (await browser.newContext()).newPage();
    await signInAsNewUser(teacher, uniqueEmail('xss'), '/');
    await onboard(teacher, 'Profe <b>Negrita</b>');
    await createBusiness(teacher, { name: NAME, slug: SLUG });
    await addSlot(teacher, { title: CLASS, daysAhead: 3 });
    await openBookings(teacher);

    const visitor = await (await browser.newContext()).newPage();
    const dialogs: string[] = [];
    visitor.on('dialog', (dialog) => dialogs.push(dialog.message()));
    await visitor.goto(`/${SLUG}`);

    await expect(visitor.getByText(NAME).first()).toBeVisible();
    await expect(visitor.getByText(CLASS).first()).toBeVisible();
    expect(await visitor.locator('img[src="x"]').count()).toBe(0);
    expect(await visitor.evaluate(() => (window as any).__xss)).toBeUndefined();
    expect(dialogs).toEqual([]);
  });
});

test.describe('alumno en rutas del profe', () => {
  test('un alumno sin comercio que abre /comercio no ve datos del comercio', async ({ page }) => {
    const leaks = trackRowsLeaked(page);
    await signInAsNewUser(page, uniqueEmail('alumno'), '/');
    await onboard(page, 'Alumna Curiosa');
    for (const route of [
      '/comercio',
      '/comercio/clientes',
      '/comercio/solicitudes',
      '/profe',
      '/ajustes',
    ]) {
      await page.goto(route);
      await expect(page.getByRole('button', { name: 'Agregar horario' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Confirmar pago' })).toHaveCount(0);
    }
    expect(
      leaks.filter((url) => /payment_request|class_session|business_member/.test(url)),
    ).toEqual([]);
  });
});

test.describe('profe de otro comercio', () => {
  test('en el link de un comercio ajeno ve la vista de alumno, nunca la del profe', async ({
    browser,
  }) => {
    const owner = await (await browser.newContext()).newPage();
    await signInAsNewUser(owner, uniqueEmail('duenio'), '/');
    await onboard(owner, 'Dueña Real');
    await createBusiness(owner, { name: `Real ${RUN_ID}`, slug: `e2e-real-${RUN_ID}` });

    const other = await (await browser.newContext()).newPage();
    await signInAsNewUser(other, uniqueEmail('intruso'), '/');
    await onboard(other, 'Profe Intruso');
    await createBusiness(other, { name: `Intruso ${RUN_ID}`, slug: `e2e-intruso-${RUN_ID}` });

    await other.goto(`/e2e-real-${RUN_ID}`);
    await expect(other.getByText(/Así te ven tus (alumnos|clientes)/)).toHaveCount(0);
    await expect(other.getByRole('button', { name: 'Agregar horario' })).toHaveCount(0);
    // Its own teacher area lists only its own business.
    await other.goto('/comercio');
    await expect(other.getByText(`Real ${RUN_ID}`)).toHaveCount(0);
  });
});
