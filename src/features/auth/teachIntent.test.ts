import { rememberTeachIntent, takeTeachIntent } from './teachIntent';

describe('teach intent', () => {
  it('is read once after answering "dar clases", then forgotten', async () => {
    await rememberTeachIntent(true);
    await expect(takeTeachIntent()).resolves.toBe(true);
    await expect(takeTeachIntent()).resolves.toBe(false);
  });

  it('is cleared when a retry answers "tomar clases"', async () => {
    await rememberTeachIntent(true);
    await rememberTeachIntent(false);
    await expect(takeTeachIntent()).resolves.toBe(false);
  });
});
