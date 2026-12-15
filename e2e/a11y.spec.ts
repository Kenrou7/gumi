import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { addSlot, createBusiness, onboard } from './support/flows';
import { openTab } from './support/overflow';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);
const SLUG = `a11y-${RUN_ID}`;

/** Serious and critical axe violations fail the spec; minor ones are left to manual review. */
async function expectNoSeriousViolations(page: Page, where: string) {
  await expect(page.getByText('Bundling')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.html.slice(0, 140)).join(' | ')}`);
  // Soft: one run lists the violations of every screen instead of stopping at the first.
  expect.soft(serious, `axe en ${where}`).toEqual([]);
}

test('axe no encuentra problemas serios en ninguna pantalla', async ({ browser }) => {
  const teacher = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();

  await test.step('profe', async () => {
    await signInAsNewUser(teacher, uniqueEmail('profe'), '/');
    await onboard(teacher, 'Profe Accesible');
    await createBusiness(teacher, { name: `Estudio Accesible ${RUN_ID}`, slug: SLUG });
    await addSlot(teacher, { title: 'Yoga', daysAhead: 1 });
    const tabs = [
      ['Agenda', 'Agenda'],
      ['Mis turnos', 'Mis turnos'],
      ['Comercios', 'Comercios'],
      ['Solicitudes', 'Solicitudes'],
      ['Alumnos', 'Alumnos'],
      ['Datos del comercio', 'Datos del comercio'],
      ['Ajustes', 'Ajustes'],
      ['Perfil', 'Perfil'],
    ] as const;
    for (const [tab, title] of tabs) {
      await openTab(teacher, tab, title);
      await expectNoSeriousViolations(teacher, `profe · ${tab}`);
    }
  });

  await test.step('alumno', async () => {
    await signInAsNewUser(student, uniqueEmail('alumno'), '/');
    await onboard(student, 'Alumno Accesible');
    await student.goto(`/${SLUG}`);
    await expectNoSeriousViolations(student, 'alumno · página del comercio');
    for (const [tab, title] of [
      ['Mis turnos', 'Mis turnos'],
      ['Comercios', 'Comercios'],
      ['Perfil', 'Perfil'],
    ] as const) {
      await openTab(student, tab, title);
      await expectNoSeriousViolations(student, `alumno · ${tab}`);
    }
  });

  await test.step('público', async () => {
    const visitor = await (await browser.newContext()).newPage();
    for (const path of ['/ingresar', `/${SLUG}`, '/explorar', '/terminos', '/privacidad']) {
      await visitor.goto(path, { waitUntil: 'networkidle' });
      await expectNoSeriousViolations(visitor, `público · ${path}`);
    }
  });
});

test('con teclado: Tab recorre /ingresar y cada parada tiene foco visible', async ({ page }) => {
  await page.goto('/ingresar', { waitUntil: 'networkidle' });
  const seen: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const ring = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      return {
        name: el.getAttribute('aria-label') ?? el.textContent?.slice(0, 30) ?? el.tagName,
        visible: ring || style.boxShadow !== 'none',
      };
    });
    if (focus) {
      expect.soft(focus.visible, `foco sin indicador visible en "${focus.name}"`).toBe(true);
      seen.push(focus.name);
    }
  }
  expect(seen.length, 'Tab debería recorrer varios elementos').toBeGreaterThan(2);
});

test('áreas de toque: lo interactivo mide 44 px en celular', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  for (const path of ['/ingresar', '/explorar']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading').first()).toBeVisible();
    const small = await page.evaluate(() => {
      const isInline = (el: HTMLElement) => getComputedStyle(el).display === 'inline';
      return (
        Array.from(
          document.querySelectorAll<HTMLElement>(
            'button, [role=button], [role=tab], [role=link], input',
          ),
        )
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          // Links inside a sentence (display: inline) are exempt from the target size (WCAG 2.5.8).
          .filter(({ el }) => el.getAttribute('role') !== 'link' || !isInline(el))
          .filter(({ box }) => box.width > 0 && (box.height < 44 || box.width < 44))
          .map(
            ({ el, box }) =>
              `${el.getAttribute('aria-label') ?? el.textContent?.slice(0, 20)} ${Math.round(box.width)}x${Math.round(box.height)}`,
          )
      );
    });
    expect.soft(small, `áreas chicas en ${path}`).toEqual([]);
  }
});
