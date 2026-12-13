import { expect, test, type Page } from '@playwright/test';

import { onboard } from './support/flows';
import { signInAsNewUser, uniqueEmail } from './support/users';

type Photo = { name: string; mimeType: string; width: number; height: number };

// Real-world shapes: big camera JPEG, portrait WebP saved with a .jpg name (as Google serves them).
const PHOTOS: Photo[] = [
  { name: 'camara.jpg', mimeType: 'image/jpeg', width: 4000, height: 3000 },
  { name: 'retrato.jpg', mimeType: 'image/webp', width: 800, height: 1200 },
  { name: 'paisaje.jpg', mimeType: 'image/jpeg', width: 800, height: 600 },
];

/** Draws a noisy picture in the browser and returns its bytes in the given format. */
async function makePhoto(page: Page, photo: Photo): Promise<Buffer> {
  const base64 = await page.evaluate(async ({ width, height, mimeType }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    for (let x = 0; x < width; x += 20) {
      for (let y = 0; y < height; y += 20) {
        ctx.fillStyle = `rgb(${(x * 7) % 255},${(y * 5) % 255},${(x + y) % 255})`;
        ctx.fillRect(x, y, 20, 20);
      }
    }
    const blob: Blob = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b!), mimeType, 0.9),
    );
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary);
  }, photo);
  return Buffer.from(base64, 'base64');
}

for (const photo of PHOTOS) {
  test(`subir ${photo.name} (${photo.mimeType} ${photo.width}x${photo.height})`, async ({
    browser,
  }) => {
    const page = await (await browser.newContext()).newPage();
    await signInAsNewUser(page, uniqueEmail('formato'), '/');
    await onboard(page, 'Foto Formato');
    await page.getByRole('tab', { name: 'Perfil' }).click();
    const buffer = await makePhoto(page, photo);

    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Subir foto' }).click();
    await (await chooser).setFiles({ name: photo.name, mimeType: photo.mimeType, buffer });
    await expect(page.getByText('Guardamos tu foto.').first()).toBeVisible();
  });
}
