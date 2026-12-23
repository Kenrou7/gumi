import type { ErrorEvent } from '@sentry/react-native';

import { scrubEvent, scrubText, scrubUrl } from './scrub';

function event(overrides: Partial<ErrorEvent>): ErrorEvent {
  return { type: undefined, ...overrides } as ErrorEvent;
}

describe('scrubText', () => {
  it('hides emails, tokens and phone numbers', () => {
    expect(scrubText('falló para ana@gumi.test al reservar')).toBe(
      'falló para [email] al reservar',
    );
    expect(scrubText('Bearer eyJhbGciOi.eyJzdWIiOiIx.c2ln')).toBe('Bearer [token]');
    expect(scrubText('llamó +54 9 11 5555-1234')).toBe('llamó [teléfono]');
  });

  it('keeps short numbers such as ids and statuses', () => {
    expect(scrubText('status 500 en la clase 1234')).toBe('status 500 en la clase 1234');
  });
});

describe('scrubUrl', () => {
  it('drops the query string and fragment', () => {
    expect(scrubUrl('https://gumi.ar/ingresar?code=abc&email=ana@gumi.test#x')).toBe(
      'https://gumi.ar/ingresar',
    );
  });
});

describe('scrubEvent', () => {
  it('keeps only the user id', () => {
    const result = scrubEvent(
      event({
        user: { id: 'u-1', email: 'ana@gumi.test', username: 'ana', ip_address: '1.2.3.4' },
      }),
    );
    expect(result.user).toEqual({ id: 'u-1' });
  });

  it('leaves no user when there is no id', () => {
    expect(scrubEvent(event({ user: { email: 'ana@gumi.test' } })).user).toBeUndefined();
  });

  it('drops cookies, headers, bodies and query strings of the request', () => {
    const result = scrubEvent(
      event({
        request: {
          url: 'https://gumi.ar/estudio?token=secreto',
          method: 'GET',
          cookies: { sb: 'x' },
          headers: { Authorization: 'Bearer x' },
          data: { email: 'ana@gumi.test' },
          query_string: 'token=secreto',
        },
      }),
    );
    expect(result.request).toEqual({ url: 'https://gumi.ar/estudio', method: 'GET' });
  });

  it('scrubs messages and exception values, and drops extras', () => {
    const result = scrubEvent(
      event({
        message: 'error de ana@gumi.test',
        exception: { values: [{ type: 'Error', value: 'sin cupo para beto@gumi.test' }] },
        extra: { name: 'Ana' },
        server_name: 'laptop-de-ana',
      }),
    );
    expect(result.message).toBe('error de [email]');
    expect(result.exception?.values?.[0]?.value).toBe('sin cupo para [email]');
    expect(result.extra).toBeUndefined();
    expect(result.server_name).toBeUndefined();
  });

  it('drops typed input and console breadcrumbs, and strips request data from the rest', () => {
    const result = scrubEvent(
      event({
        breadcrumbs: [
          { category: 'ui.input', message: 'ana@gumi.test' },
          { category: 'console', message: 'hola ana@gumi.test' },
          {
            category: 'fetch',
            data: {
              url: 'https://x.supabase.co/rest/v1/p?email=eq.ana@gumi.test',
              status_code: 400,
            },
          },
          { category: 'navigation', data: { from: '/a?x=1', to: '/b?y=2' } },
        ],
      }),
    );
    expect(result.breadcrumbs).toEqual([
      { category: 'fetch', data: { url: 'https://x.supabase.co/rest/v1/p', status_code: 400 } },
      { category: 'navigation', data: { from: '/a', to: '/b' } },
    ]);
  });
});
