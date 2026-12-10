import { rememberPendingBusiness, takePendingBusiness } from './pendingBusiness';

describe('pending business', () => {
  it('returns the remembered slug once, then nothing', async () => {
    await rememberPendingBusiness('estudio-gumi');
    await expect(takePendingBusiness()).resolves.toBe('estudio-gumi');
    await expect(takePendingBusiness()).resolves.toBeNull();
  });
});
