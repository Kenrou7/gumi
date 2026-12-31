import {
  devicePlatform,
  permissionSteps,
  pushSupport,
  settingsView,
  shouldOfferAfterBooking,
  urlBase64ToUint8Array,
  withTimeout,
  type DeviceState,
  type PushEnv,
} from './pushLogic';

const CAPABLE: PushEnv = {
  isWeb: true,
  isIos: false,
  standalone: false,
  secureContext: true,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  vapidKey: 'BKey',
};

describe('pushSupport', () => {
  it('a capable browser can subscribe', () => {
    expect(pushSupport(CAPABLE)).toBe('supported');
  });

  it('the native apps do not use the browser flow', () => {
    expect(pushSupport({ ...CAPABLE, isWeb: false })).toBe('unsupported');
  });

  it('a build without the VAPID key has nothing to subscribe to', () => {
    expect(pushSupport({ ...CAPABLE, vapidKey: undefined })).toBe('not-configured');
    expect(pushSupport({ ...CAPABLE, vapidKey: '' })).toBe('not-configured');
  });

  it('iPhone in a Safari tab is told to install first, even though it has no PushManager', () => {
    const tab = { ...CAPABLE, isIos: true, hasPushManager: false };
    expect(pushSupport(tab)).toBe('needs-install');
    expect(pushSupport({ ...tab, standalone: true, hasPushManager: true })).toBe('supported');
  });

  it.each(['secureContext', 'hasServiceWorker', 'hasPushManager', 'hasNotification'] as const)(
    'missing %s means unsupported',
    (capability) => {
      expect(pushSupport({ ...CAPABLE, [capability]: false })).toBe('unsupported');
    },
  );
});

const READY: DeviceState = { support: 'supported', permission: 'default', subscribed: false };

describe('shouldOfferAfterBooking', () => {
  it('offers once, when nothing was decided yet', () => {
    expect(shouldOfferAfterBooking(READY, false)).toBe(true);
  });

  it('offers again when the permission was fixed in the browser but nothing is subscribed', () => {
    expect(shouldOfferAfterBooking({ ...READY, permission: 'granted' }, false)).toBe(true);
  });

  it.each([
    ['already closed', READY, true],
    ['blocked in the browser', { ...READY, permission: 'denied' as const }, false],
    ['already subscribed', { ...READY, subscribed: true }, false],
    ['needs the install first', { ...READY, support: 'needs-install' as const }, false],
    ['unsupported', { ...READY, support: 'unsupported' as const }, false],
  ])('does not offer when %s', (_name, state, dismissed) => {
    expect(shouldOfferAfterBooking(state, dismissed)).toBe(false);
  });
});

describe('settingsView', () => {
  it('shows the switch, or the blocked / install / unsupported explanation', () => {
    expect(settingsView(READY)).toBe('toggle');
    expect(settingsView({ ...READY, permission: 'granted', subscribed: true })).toBe('toggle');
    expect(settingsView({ ...READY, permission: 'denied' })).toBe('blocked');
    expect(settingsView({ ...READY, support: 'needs-install' })).toBe('install');
    expect(settingsView({ ...READY, support: 'unsupported' })).toBe('unsupported');
    expect(settingsView({ ...READY, support: 'not-configured' })).toBe('unsupported');
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodes base64url with and without padding', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array('AQI'))).toEqual([1, 2]);
  });

  it('maps the url-safe alphabet back', () => {
    // 0xfb 0xff 0xbf encodes to "+/+/" in base64 and "-_-_" in base64url.
    expect(Array.from(urlBase64ToUint8Array('-_-_'))).toEqual([0xfb, 0xff, 0xbf]);
  });
});

describe('devicePlatform', () => {
  it.each([
    ['Mozilla/5.0 (Linux; Android 14; moto edge 50 pro) Chrome/159', 'android'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/159', 'mac'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/159', 'windows'],
    ['Mozilla/5.0 (X11; Linux x86_64) Firefox/130', 'other'],
  ])('%s → %s', (ua, expected) => {
    expect(devicePlatform(ua)).toBe(expected);
  });
});

describe('permissionSteps', () => {
  it('goes from the site to the system, with the system step of that device', () => {
    const mac = permissionSteps('mac');
    expect(mac).toHaveLength(3);
    expect(mac[0]).toMatch(/candado/);
    expect(mac[1]).toMatch(/Ajustes del Sistema/);
    expect(permissionSteps('android')[1]).toMatch(/Ajustes de Android/);
  });
});

describe('withTimeout', () => {
  afterEach(() => jest.useRealTimers());

  it('answers with the fallback when the promise never settles', async () => {
    jest.useFakeTimers();
    const never = new Promise<string>(() => undefined);
    const result = withTimeout(never, 1000, 'ignored');
    jest.advanceTimersByTime(1000);
    await expect(result).resolves.toBe('ignored');
  });

  it('keeps the real answer, and the real error, when they come in time', async () => {
    await expect(withTimeout(Promise.resolve('granted'), 1000, 'ignored')).resolves.toBe('granted');
    await expect(withTimeout(Promise.reject(new Error('boom')), 1000, 'x')).rejects.toThrow('boom');
  });
});
