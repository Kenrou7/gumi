import { expect, test } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

test('en 360 px los selectores de Ajustes pasan a lista y se puede elegir "1 día antes"', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signInAsNewUser(page, uniqueEmail('selector'), '/');
  await onboard(page, 'Alumna Selector');
  await page.goto('/ajustes');
  const group = page.getByRole('radiogroup', { name: 'Avisarme antes de la reserva' });
  const option = (name: string) => group.getByRole('radio', { name });
  await option('1 día antes').click();
  await expect(option('1 día antes')).toBeChecked();
  // Every option stays inside the screen.
  for (const name of ['Sin aviso', '1 hora antes', '3 horas antes', '1 día antes']) {
    const box = await option(name).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  }
});
