/**
 * What this device can do about push notices.
 * - `supported`: the browser can subscribe (an install is not needed, except on iPhone).
 * - `needs-install`: iPhone/iPad only deliver push to an app added to the home screen.
 * - `unsupported`: the browser (or an in-app browser) has no push, or this is not the web build.
 * - `not-configured`: the build has no VAPID key, so there is nothing to subscribe to.
 */
export type PushSupport = 'supported' | 'needs-install' | 'unsupported' | 'not-configured';

export type PushEnv = {
  /** Native apps will get their own push later; the browser flow is the web build only. */
  isWeb: boolean;
  isIos: boolean;
  /** Running as the installed app (display-mode: standalone, or navigator.standalone on iPhone). */
  standalone: boolean;
  secureContext: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  vapidKey: string | undefined;
};

export function pushSupport(env: PushEnv): PushSupport {
  if (!env.isWeb) return 'unsupported';
  if (!env.vapidKey) return 'not-configured';
  // iOS Safari in a tab has no PushManager at all: say what to do instead of "no soportado".
  if (env.isIos && !env.standalone) return 'needs-install';
  if (!env.secureContext || !env.hasServiceWorker || !env.hasPushManager || !env.hasNotification) {
    return 'unsupported';
  }
  return 'supported';
}

export type DeviceState = {
  support: PushSupport;
  permission: NotificationPermission;
  /** This browser has a push subscription (and the permission that keeps it alive). */
  subscribed: boolean;
};

/** The permission is asked after a booking, once: never when the person already decided. */
export function shouldOfferAfterBooking(state: DeviceState, dismissed: boolean): boolean {
  return (
    state.support === 'supported' &&
    state.permission === 'default' &&
    !state.subscribed &&
    !dismissed
  );
}

/** What the Ajustes card shows for this device. */
export type SettingsView = 'toggle' | 'blocked' | 'install' | 'unsupported';

export function settingsView(state: DeviceState): SettingsView {
  if (state.support === 'needs-install') return 'install';
  if (state.support !== 'supported') return 'unsupported';
  return state.permission === 'denied' ? 'blocked' : 'toggle';
}

/** The browser wants the VAPID public key as bytes; it travels as base64url text. */
export function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

export const PUSH_PROMPT_DISMISSED_KEY = 'gumi.pushPromptDismissed';
/** The account that turned push on in this browser: only that account gets the device back at sign in. */
export const PUSH_OWNER_KEY = 'gumi.pushOwner';
