import { parsePendingBooking, rememberPendingBooking, takePendingBooking } from './pendingBusiness';

describe('pending booking', () => {
  it('returns the remembered business and class once, then nothing', async () => {
    await rememberPendingBooking({ slug: 'estudio-gumi', sessionId: 's-1' });
    await expect(takePendingBooking()).resolves.toEqual({
      slug: 'estudio-gumi',
      sessionId: 's-1',
    });
    await expect(takePendingBooking()).resolves.toBeNull();
  });
});

describe('parsePendingBooking', () => {
  it('reads the slug-only value earlier versions stored', () => {
    expect(parsePendingBooking('estudio-gumi')).toEqual({ slug: 'estudio-gumi', sessionId: null });
  });

  it('ignores empty or malformed values', () => {
    expect(parsePendingBooking(null)).toBeNull();
    expect(parsePendingBooking('')).toBeNull();
    expect(parsePendingBooking('{"sessionId":"s-1"}')).toBeNull();
    jest.spyOn(console, 'warn').mockImplementationOnce(() => undefined);
    expect(parsePendingBooking('{roto')).toBeNull();
  });

  it('drops a session id that is not text', () => {
    expect(parsePendingBooking('{"slug":"a","sessionId":3}')).toEqual({
      slug: 'a',
      sessionId: null,
    });
  });
});
