import { installAction, isIosDevice, showInstallBanner, type InstallEnv } from './installLogic';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

const base: InstallEnv = {
  isWeb: true,
  standalone: false,
  installed: false,
  hasPromptEvent: false,
  userAgent: ANDROID,
  maxTouchPoints: 5,
};

describe('installAction', () => {
  it('opens the browser dialog when the browser sent the install event', () => {
    expect(installAction({ ...base, hasPromptEvent: true })).toBe('prompt');
  });

  it('shows the steps on iPhone, and on iPad that reports as a Mac', () => {
    expect(installAction({ ...base, userAgent: IPHONE })).toBe('ios-steps');
    expect(installAction({ ...base, userAgent: MAC, maxTouchPoints: 5 })).toBe('ios-steps');
  });

  it('does not treat a real Mac as an iPad', () => {
    expect(isIosDevice(MAC, 0)).toBe(false);
    expect(installAction({ ...base, userAgent: MAC, maxTouchPoints: 0 })).toBe('unsupported');
  });

  it('explains when the browser cannot install', () => {
    expect(installAction(base)).toBe('unsupported');
  });

  it('hides everything once installed, in any form', () => {
    expect(installAction({ ...base, hasPromptEvent: true, standalone: true })).toBe('hidden');
    expect(installAction({ ...base, userAgent: IPHONE, standalone: true })).toBe('hidden');
    expect(installAction({ ...base, hasPromptEvent: true, installed: true })).toBe('hidden');
  });

  it('hides outside the web build', () => {
    expect(installAction({ ...base, isWeb: false, hasPromptEvent: true })).toBe('hidden');
  });
});

describe('showInstallBanner', () => {
  const ok = { signedIn: true, isPhone: true, dismissed: false };

  it('shows on a phone with a session', () => {
    expect(showInstallBanner('prompt', ok)).toBe(true);
    expect(showInstallBanner('ios-steps', ok)).toBe(true);
  });

  it.each([
    ['hidden action', 'hidden' as const, ok],
    ['no session', 'prompt' as const, { ...ok, signedIn: false }],
    ['wide screen', 'prompt' as const, { ...ok, isPhone: false }],
    ['closed before', 'prompt' as const, { ...ok, dismissed: true }],
  ])('does not show with %s', (_name, action, opts) => {
    expect(showInstallBanner(action, opts)).toBe(false);
  });
});
