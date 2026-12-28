import { expect, test } from '@playwright/test';

import { createBusiness, onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

const RUN_ID = Math.random().toString(36).slice(2, 8);

/**
 * 20:10:30 of yesterday in Buenos Aires (UTC-3, no DST): an hour inside the grid and always
 * earlier than the real clock, so the session the server just issued never looks expired.
 */
function yesterdayAt2010(): Date {
  const baNow = new Date(Date.now() - 3 * 3600_000);
  const baMidnightUtc = Date.UTC(baNow.getUTCFullYear(), baNow.getUTCMonth(), baNow.getUTCDate());
  return new Date(baMidnightUtc - 24 * 3600_000 + (20 * 60 + 10) * 60_000 + 30_000 + 3 * 3600_000);
}

test('el calendario abre mostrando la hora actual y la línea avanza con el reloj', async ({
  page,
}) => {
  await page.clock.install({ time: yesterdayAt2010() });
  await signInAsNewUser(page, uniqueEmail('ahora'), '/');
  await onboard(page, 'Profe Hora Actual');
  await createBusiness(page, { name: `Estudio Ahora ${RUN_ID}`, slug: `ahora-${RUN_ID}` });
  await expect(page.getByRole('radio', { name: 'Calendario' })).toBeChecked();

  // 20:10 is far below the morning: only the opening scroll brings the line into view.
  const line = page.getByTestId('now-line');
  // The line has no clock label (the card asks for the line alone); it is a 2 px bar.
  await expect(line).toBeAttached();
  // Today reads "Hoy" in the day header, not only a coloured circle.
  const today = page.getByTestId('calendar-today');
  await expect(today).toHaveText('Hoy');
  // Bring the calendar's top to the top of the page (the inner grid keeps its own scroll).
  await today.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect(line.locator('div').first()).toBeInViewport();
  const top = await line.boundingBox();
  await page.clock.fastForward('01:00');
  // A minute later the line has moved down.
  await expect.poll(async () => (await line.boundingBox())?.y ?? 0).toBeGreaterThan(top?.y ?? 0);
});
