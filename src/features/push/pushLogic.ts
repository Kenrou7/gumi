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

/**
 * The permission is asked after a booking, once. A permission already granted but without a
 * subscription (it was fixed in the browser after a failed try) is offered again; a block is not.
 */
export function shouldOfferAfterBooking(state: DeviceState, dismissed: boolean): boolean {
  return (
    state.support === 'supported' &&
    state.permission !== 'denied' &&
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

/**
 * How asking for push ended. `ignored` is the browser's dialog left unanswered (or a browser that
 * answers "default" without showing it, e.g. Chrome with its notifications off in the system):
 * the person did not decide, so the offer is not spent.
 */
export type EnableResult = 'enabled' | 'denied' | 'ignored';

/** How long to wait for the browser's permission dialog before giving the button back. */
export const PERMISSION_TIMEOUT_MS = 30_000;

export type DevicePlatform = 'android' | 'mac' | 'windows' | 'other';

export function devicePlatform(userAgent: string): DevicePlatform {
  if (/android/i.test(userAgent)) return 'android';
  if (/windows/i.test(userAgent)) return 'windows';
  if (/macintosh|mac os x/i.test(userAgent)) return 'mac';
  return 'other';
}

const SYSTEM_STEP: Record<DevicePlatform, string> = {
  android: 'Ajustes de Android → Apps → Chrome → Notificaciones: tienen que estar activadas.',
  mac: 'Ajustes del Sistema → Notificaciones → Google Chrome: permitir notificaciones (y reabrí Chrome).',
  windows: 'Configuración → Sistema → Notificaciones: activadas, y Chrome o Edge en la lista.',
  other: 'En los ajustes del sistema, permití las notificaciones del navegador.',
};

/** Steps to unblock push, from the site to the system. Short lines: they are read on a phone. */
export function permissionSteps(platform: DevicePlatform): string[] {
  return [
    'En el navegador: tocá el candado junto a la dirección → Permisos → Notificaciones → Permitir.',
    SYSTEM_STEP[platform],
    'Revisá que no esté activado "No molestar" o un modo de concentración.',
  ];
}

export function systemStep(platform: DevicePlatform): string {
  return SYSTEM_STEP[platform];
}

export function permissionProblem(result: EnableResult): string {
  return result === 'denied'
    ? 'El navegador no nos dejó mandarte avisos.'
    : 'No se abrió el pedido de permiso, o quedó sin responder.';
}

/** Gives up waiting on a promise that may never settle (an unanswered dialog). */
export function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: T): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => resolve(onTimeout), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (cause: unknown) => {
        clearTimeout(timer);
        reject(cause);
      },
    );
  });
}

export const PUSH_PROMPT_DISMISSED_KEY = 'gumi.pushPromptDismissed';
/** The account that turned push on in this browser: only that account gets the device back at sign in. */
export const PUSH_OWNER_KEY = 'gumi.pushOwner';
