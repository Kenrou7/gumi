/** @jest-environment node */
const { onRequestGet } = require('./[slug].js');

const LOGO = '0b9c9c2e-5d0b-4f55-a0a5-111111111111/1700000000.jpg';
const config = {
  appUrl: 'https://gumi.ar',
  supabaseUrl: 'https://abc.supabase.co',
  supabaseKey: 'k',
};
const html = '<html><head><title>Gumi</title></head><body>app</body></html>';

const store = new Map();
beforeEach(() => {
  store.clear();
  global.caches = {
    default: {
      match: async (req) => store.get(req.url)?.clone(),
      put: async (req, res) => void store.set(req.url, res),
    },
  };
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const context = (slug, { type = 'text/html' } = {}) => ({
  request: new Request(`https://gumi.ar/${slug}`),
  params: { slug },
  env: { ASSETS: { fetch: jest.fn(async () => Response.json(config)) } },
  next: async () => new Response(html, { headers: { 'Content-Type': type } }),
});

const mockRpc = (impl) => jest.spyOn(global, 'fetch').mockImplementation(impl);
const rpcRows = (rows) => async () => Response.json(rows);

describe('business link preview Function', () => {
  it('serves the page with the business tags', async () => {
    const fetchMock = mockRpc(
      rpcRows([{ name: 'Alfarería', description: 'Cerámica', address: '', logo_path: LOGO }]),
    );
    const res = await onRequestGet(context('alfareria'));
    const body = await res.text();
    expect(body).toContain('<title>Alfarería · Gumi</title>');
    expect(body).toContain('<body>app</body>');
    expect(res.headers.get('Content-Type')).toContain('text/html');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://abc.supabase.co/rest/v1/rpc/get_public_business',
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ p_slug: 'alfareria' });
  });

  it('keeps the generic page for a slug that does not exist', async () => {
    mockRpc(rpcRows([]));
    expect(await (await onRequestGet(context('no-existe'))).text()).toBe(html);
  });

  it('keeps the generic page when the lookup fails, and tries again next time', async () => {
    const fetchMock = mockRpc(async () => new Response('boom', { status: 500 }));
    expect(await (await onRequestGet(context('falla'))).text()).toBe(html);
    expect(console.error).toHaveBeenCalled();
    fetchMock.mockImplementation(rpcRows([{ name: 'Ya anda' }]));
    expect(await (await onRequestGet(context('falla'))).text()).toContain('Ya anda · Gumi');
  });

  it('asks the database once for visits within the cache window', async () => {
    const fetchMock = mockRpc(rpcRows([{ name: 'Cacheado' }]));
    await onRequestGet(context('cache'));
    const second = await onRequestGet(context('cache'));
    expect(await second.text()).toContain('Cacheado');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not look up files or non-HTML answers', async () => {
    const fetchMock = mockRpc(rpcRows([{ name: 'X' }]));
    await onRequestGet(context('favicon.ico'));
    await onRequestGet(context('privacidad', { type: 'application/json' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
