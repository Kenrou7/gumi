import { businessUrl, publicAppUrl } from './links';

describe('publicAppUrl', () => {
  const original = process.env.EXPO_PUBLIC_APP_URL;
  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_APP_URL;
    else process.env.EXPO_PUBLIC_APP_URL = original;
  });

  it('uses the configured domain, without a trailing slash', () => {
    process.env.EXPO_PUBLIC_APP_URL = ' https://turnos.example.com/ ';
    expect(publicAppUrl()).toBe('https://turnos.example.com');
    expect(businessUrl('estudio-gumi')).toBe('https://turnos.example.com/estudio-gumi');
  });

  it('falls back to the address the web app is served from', () => {
    delete process.env.EXPO_PUBLIC_APP_URL;
    const location = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:8081' },
      configurable: true,
    });
    try {
      expect(publicAppUrl()).toBe('http://localhost:8081');
    } finally {
      if (location) Object.defineProperty(window, 'location', location);
      else Reflect.deleteProperty(window, 'location');
    }
  });

  it('asks for the variable when there is no web address to fall back to', () => {
    delete process.env.EXPO_PUBLIC_APP_URL;
    expect(() => publicAppUrl()).toThrow('EXPO_PUBLIC_APP_URL');
  });
});
