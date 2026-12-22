import {
  createRateLimiter,
  resolveMap,
  resolvePreview,
  staticMapUrl,
  type MapDeps,
  type PreviewDeps,
} from './mapLogic';

const IMAGE = { ok: true, bytes: new ArrayBuffer(4), contentType: 'image/png' };
const PLACE = { latitude: -31.4201, longitude: -64.1888, pausedAt: null };

function deps(overrides: Partial<MapDeps> = {}): MapDeps {
  return {
    apiKey: 'secret-key',
    findBusiness: jest.fn().mockResolvedValue(PLACE),
    fetchMap: jest.fn().mockResolvedValue(IMAGE),
    ...overrides,
  };
}

const params = (query: string) => new URLSearchParams(query);

describe('staticMapUrl', () => {
  it('centers a pin on the point (lon,lat order) at 2x', () => {
    const url = new URL(staticMapUrl(-31.4201, -64.1888, false, 'k'));
    expect(url.searchParams.get('center')).toBe('lonlat:-64.1888,-31.4201');
    expect(url.searchParams.get('marker')).toContain('lonlat:-64.1888,-31.4201');
    expect(url.searchParams.get('scaleFactor')).toBe('2');
    expect(url.searchParams.get('style')).toBe('osm-bright');
  });

  it('uses the dark style in dark mode', () => {
    expect(new URL(staticMapUrl(0, 0, true, 'k')).searchParams.get('style')).toBe('dark-matter');
  });
});

describe('resolveMap', () => {
  it('returns the image of a shop with coordinates', async () => {
    const d = deps();
    const outcome = await resolveMap(params('slug=estudio-gumi'), d);
    expect(outcome).toEqual({ kind: 'image', bytes: IMAGE.bytes, contentType: 'image/png' });
    expect(d.findBusiness).toHaveBeenCalledWith('estudio-gumi');
  });

  it('ignores coordinates sent by the client', async () => {
    const d = deps();
    await resolveMap(params('slug=estudio-gumi&lat=1&lon=2&center=lonlat:9,9'), d);
    const url = new URL((d.fetchMap as jest.Mock).mock.calls[0][0]);
    expect(url.searchParams.get('center')).toBe('lonlat:-64.1888,-31.4201');
  });

  it('is 404 for a slug that does not exist, without calling Geoapify', async () => {
    const d = deps({ findBusiness: jest.fn().mockResolvedValue(null) });
    expect(await resolveMap(params('slug=nada'), d)).toEqual({
      kind: 'error',
      status: 404,
      error: 'not_found',
    });
    expect(d.fetchMap).not.toHaveBeenCalled();
  });

  it('is 404 for a paused shop', async () => {
    const d = deps({
      findBusiness: jest.fn().mockResolvedValue({ ...PLACE, pausedAt: '2026-12-01T00:00:00Z' }),
    });
    expect(await resolveMap(params('slug=pausado'), d)).toMatchObject({ status: 404 });
    expect(d.fetchMap).not.toHaveBeenCalled();
  });

  it('is 404 for a shop without coordinates', async () => {
    const d = deps({
      findBusiness: jest.fn().mockResolvedValue({ ...PLACE, latitude: null, longitude: null }),
    });
    expect(await resolveMap(params('slug=sin-punto'), d)).toMatchObject({ status: 404 });
    expect(d.fetchMap).not.toHaveBeenCalled();
  });

  it('is 400 for a missing or malformed slug, without touching the database', async () => {
    const d = deps();
    expect(await resolveMap(params(''), d)).toMatchObject({ status: 400 });
    expect(await resolveMap(params('slug=A%20B%27%3B--'), d)).toMatchObject({ status: 400 });
    expect(d.findBusiness).not.toHaveBeenCalled();
  });

  it('is 502 when Geoapify fails or answers something that is not an image', async () => {
    const failed = deps({ fetchMap: jest.fn().mockResolvedValue({ ...IMAGE, ok: false }) });
    expect(await resolveMap(params('slug=estudio-gumi'), failed)).toEqual({
      kind: 'error',
      status: 502,
      error: 'map_unavailable',
    });
    const html = deps({
      fetchMap: jest.fn().mockResolvedValue({ ...IMAGE, contentType: 'text/html' }),
    });
    expect(await resolveMap(params('slug=estudio-gumi'), html)).toMatchObject({ status: 502 });
  });

  it('is a 500 with a reason, and logs the cause, when the database lookup fails', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const d = deps({
      findBusiness: jest.fn().mockRejectedValue(new Error('permission denied for table business')),
    });
    expect(await resolveMap(params('slug=estudio-gumi'), d)).toEqual({
      kind: 'error',
      status: 500,
      error: 'lookup_failed',
    });
    expect(log).toHaveBeenCalledWith('business-map: business lookup failed', expect.any(Error));
    expect(d.fetchMap).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('never puts the key in an error', async () => {
    const d = deps({ fetchMap: jest.fn().mockResolvedValue({ ...IMAGE, ok: false }) });
    expect(JSON.stringify(await resolveMap(params('slug=estudio-gumi'), d))).not.toContain(
      'secret-key',
    );
  });
});

describe('createRateLimiter', () => {
  it('allows up to the limit per key and resets after the window', () => {
    let time = 0;
    const allow = createRateLimiter(2, 1000, () => time);
    expect([allow('a'), allow('a'), allow('a')]).toEqual([true, true, false]);
    expect(allow('b')).toBe(true);
    time = 1000;
    expect(allow('a')).toBe(true);
  });
});

describe('resolvePreview', () => {
  const previewDeps = (overrides: Partial<PreviewDeps> = {}): PreviewDeps => ({
    apiKey: 'secret-key',
    fetchMap: jest.fn().mockResolvedValue(IMAGE),
    allow: () => true,
    ...overrides,
  });

  it('draws the point the client sends, in the requested theme', async () => {
    const d = previewDeps();
    const outcome = await resolvePreview({ latitude: -34.6, longitude: -58.4, theme: 'dark' }, d);
    expect(outcome).toMatchObject({ kind: 'image', contentType: 'image/png' });
    const url = new URL((d.fetchMap as jest.Mock).mock.calls[0][0]);
    expect(url.searchParams.get('center')).toBe('lonlat:-58.4,-34.6');
    expect(url.searchParams.get('style')).toBe('dark-matter');
  });

  it.each([
    [null],
    [{}],
    [{ latitude: '1', longitude: 2 }],
    [{ latitude: 91, longitude: 0 }],
    [{ latitude: 0, longitude: 181 }],
    [{ latitude: Number.NaN, longitude: 0 }],
  ])('rejects invalid coordinates %j without calling Geoapify', async (body) => {
    const d = previewDeps();
    expect(await resolvePreview(body, d)).toEqual({
      kind: 'error',
      status: 400,
      error: 'invalid_coordinates',
    });
    expect(d.fetchMap).not.toHaveBeenCalled();
  });

  it('is 429 when the account is over its limit', async () => {
    const d = previewDeps({ allow: () => false });
    expect(await resolvePreview({ latitude: 0, longitude: 0 }, d)).toMatchObject({ status: 429 });
    expect(d.fetchMap).not.toHaveBeenCalled();
  });

  it('is 502 when Geoapify fails', async () => {
    const d = previewDeps({ fetchMap: jest.fn().mockResolvedValue({ ...IMAGE, ok: false }) });
    expect(await resolvePreview({ latitude: 0, longitude: 0 }, d)).toMatchObject({ status: 502 });
  });
});
