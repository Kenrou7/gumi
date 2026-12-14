import { expect, type Page } from '@playwright/test';

import { BUSINESS_SECTIONS, openBusinessSection, type BusinessSection } from './flows';

function isBusinessSection(name: string): name is BusinessSection {
  return (BUSINESS_SECTIONS as readonly string[]).includes(name);
}

/** Phones (360/390/430), tablet and desktop widths the responsive card asks to cover. */
export const WIDTHS = [360, 390, 430, 768, 1280] as const;

/**
 * Fails when the page scrolls sideways: the document is wider than the window, or a visible
 * element pokes out of its right edge.
 */
export async function expectNoHorizontalScroll(page: Page, where: string) {
  const offenders = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const found: string[] = [];
    if (document.documentElement.scrollWidth > viewport) found.push('document');
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || box.right <= viewport + 1) continue;
      found.push(
        `${el.tagName.toLowerCase()}[${el.getAttribute('aria-label') ?? el.textContent?.slice(0, 30)}]`,
      );
      if (found.length >= 5) break;
    }
    return found;
  });
  expect(offenders, `overflow horizontal en ${where}`).toEqual([]);
}

/** Switches tab and waits until it is the selected one (the screen swap is not instant). */
export async function openTab(page: Page, name: string, screenTitle: string) {
  if (isBusinessSection(name)) {
    await openBusinessSection(page, name);
    // On phones the item lives in a sheet that closes: "Mi comercio" itself is marked.
    await expect(
      page.getByRole('tab', { selected: true, name: new RegExp(`^(${name}|Mi comercio)`) }),
    ).toBeVisible();
  } else {
    const tab = page.getByRole('tab', { name, exact: true });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
  // Readiness signal only: the dev server bundles each route on first visit, so the old
  // screen stays up until the new one's heading shows.
  await expect(page.getByRole('heading', { name: screenTitle, exact: true })).toBeVisible();
}

/** Waits for the dev server's "Bundling…" overlay and for the screen's data requests. */
async function settle(page: Page) {
  await expect(page.getByText('Bundling')).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading').first()).toBeVisible();
}

/** Checks a screen at every width, leaving the viewport as it found it. */
export async function expectFitsAllWidths(page: Page, where: string) {
  // Screens fetch on mount: measure the loaded layout, not the empty one.
  await settle(page);
  const original = page.viewportSize();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: original?.height ?? 800 });
    await expectNoHorizontalScroll(page, `${where} a ${width}px`);
  }
  if (original) await page.setViewportSize(original);
}
