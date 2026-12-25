import { expect, test, type Page } from '@playwright/test';

import { onboard } from './support/flows';
import { latestCode, mailWithSubject } from './support/mail';
import { createSession, signInAsNewUser, uniqueEmail } from './support/users';

async function openChangeMail(page: Page) {
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await page.getByRole('button', { name: 'Cambiar mail' }).click();
}

async function askCode(page: Page, newEmail: string) {
  await page.getByLabel('Mail nuevo').fill(newEmail);
  await page.getByRole('button', { name: 'Enviarme el código' }).click();
}

test('cambiar el mail con el código que llega solo al mail nuevo', async ({ browser }) => {
  const oldEmail = uniqueEmail('cambio-viejo');
  const newEmail = uniqueEmail('cambio-nuevo');
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, oldEmail, '/');
  await onboard(page, 'Cambio Mail');

  await test.step('el mail nuevo recibe un código de 6 dígitos (sin link)', async () => {
    await openChangeMail(page);
    await askCode(page, newEmail);
    await expect(page.getByLabel('Código')).toBeVisible();
    const text = await mailWithSubject(newEmail, 'cambiar el mail');
    expect(text).toMatch(/\b\d{6}\b/);
    expect(text).not.toMatch(/https?:\/\//);
  });

  await test.step('un código incorrecto no cambia nada', async () => {
    await page.getByLabel('Código').fill('000000');
    await page.getByRole('button', { name: 'Confirmar mail' }).click();
    await expect(page.getByText('El código no es correcto o ya venció.')).toBeVisible();
  });

  await test.step('el código correcto cambia el mail y el viejo recibe el aviso', async () => {
    await page.getByLabel('Código').fill(await latestCode(newEmail));
    await page.getByRole('button', { name: 'Confirmar mail' }).click();
    await expect(page.getByText('Listo, cambiamos tu mail.').first()).toBeVisible();
    await expect(page.getByText(newEmail)).toBeVisible();
    const notice = await mailWithSubject(oldEmail, 'Cambiaron el mail');
    expect(notice).not.toMatch(/\b\d{6}\b/);
  });
});

test('cambiar el mail: mail ya usado, mismo mail y cancelar', async ({ browser }) => {
  const email = uniqueEmail('cambio-casos');
  const taken = uniqueEmail('cambio-ocupado');
  await createSession(taken);
  const page = await (await browser.newContext()).newPage();
  await signInAsNewUser(page, email, '/');
  await onboard(page, 'Cambio Casos');
  await openChangeMail(page);

  await test.step('el mismo mail que ya tiene no se acepta', async () => {
    await askCode(page, email);
    await expect(page.getByText('Ese ya es tu mail.')).toBeVisible();
    await expect(page.getByLabel('Código', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Mail nuevo')).toBeVisible();
  });

  await test.step('un mail de otra cuenta no avisa quién lo tiene', async () => {
    await askCode(page, taken);
    await expect(page.getByText('No pudimos usar ese mail. Probá con otro.')).toBeVisible();
  });

  await test.step('Cancelar vuelve al botón y deja el mail como estaba', async () => {
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('button', { name: 'Cambiar mail' })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });
});
