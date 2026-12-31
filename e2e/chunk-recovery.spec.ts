import { expect, test, type Page } from '@playwright/test';

// The screen files the home page links to are fetched only on navigation. Blocking one stands in
// for "a Deploy removed it while the tab was open".
const TERMS_FILE = '**/_expo/static/js/web/terminos-*.js';

async function openHomeThenTerms(page: Page) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Términos y condiciones' }).click();
}

test('si falta el archivo de una pantalla, recarga una sola vez y queda en la pantalla de destino', async ({
  page,
}) => {
  let requests = 0;
  await page.route(TERMS_FILE, (route) => {
    requests += 1;
    // Only the first request fails: the "new version" has the file.
    return requests === 1 ? route.abort() : route.continue();
  });
  await openHomeThenTerms(page);

  await expect(page).toHaveURL(/\/terminos$/);
  await expect(page.getByRole('heading', { name: /términos/i }).first()).toBeVisible();
  await expect(page.getByText('Algo salió mal')).toHaveCount(0);
  // The failed request and the one after the reload.
  expect(requests).toBe(2);
});

test('si ya se recargó hace poco y vuelve a fallar, muestra la pantalla de error propia y no recarga en bucle', async ({
  page,
}) => {
  // A reload just happened (what the first failure leaves behind): this failure must not reload.
  await page.addInitScript(() => {
    sessionStorage.setItem('gumi.chunk-reload-at', String(Date.now()));
  });
  let requests = 0;
  await page.route(TERMS_FILE, (route) => {
    requests += 1;
    return route.abort();
  });
  await openHomeThenTerms(page);

  await expect(page.getByRole('heading', { name: 'Algo salió mal' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Volver a cargar' })).toBeVisible();
  await page.getByRole('button', { name: 'Ir al inicio' }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  expect(requests).toBe(1);
});
