// Web push on this browser: the Notification permission, the service worker's PushManager and the
// subscription the server needs. Browser-only; every caller checks `pushSupport` first.
import { Platform } from 'react-native';

import type { TypedSupabaseClient } from '@/lib/supabase/client';

import { deletePushSubscription, savePushSubscription, type PushKeys } from './pushApi';
import { isIosDevice } from '@/features/install/installLogic';
import { pushSupport, urlBase64ToUint8Array, type DeviceState, type PushEnv } from './pushLogic';

const SERVICE_WORKER_URL = '/sw.js';

export function readPushEnv(): PushEnv {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return {
      isWeb: false,
      isIos: false,
      standalone: false,
      secureContext: false,
      hasServiceWorker: false,
      hasPushManager: false,
      hasNotification: false,
      vapidKey: undefined,
    };
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    isWeb: true,
    isIos: isIosDevice(navigator.userAgent, navigator.maxTouchPoints),
    standalone: window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
    secureContext: window.isSecureContext,
    hasServiceWorker: 'serviceWorker' in navigator,
    hasPushManager: 'PushManager' in window,
    hasNotification: 'Notification' in window,
    vapidKey: process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY,
  };
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

function keysOf(subscription: PushSubscription): PushKeys {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('La suscripción no tiene claves');
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

export async function readDeviceState(): Promise<DeviceState> {
  const support = pushSupport(readPushEnv());
  if (support !== 'supported') {
    const permission = 'Notification' in globalThis ? Notification.permission : 'default';
    return { support, permission, subscribed: false };
  }
  const subscription = await currentSubscription();
  return {
    support,
    permission: Notification.permission,
    subscribed: subscription !== null && Notification.permission === 'granted',
  };
}

async function subscribeWithKey(
  registration: ServiceWorkerRegistration,
  vapidKey: string,
): Promise<PushSubscription> {
  const options = { userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) };
  try {
    return await registration.pushManager.subscribe(options);
  } catch (cause) {
    // A subscription made with another VAPID key (the same browser used on dev and production)
    // blocks a new one until it is dropped.
    if (cause instanceof DOMException && cause.name === 'InvalidStateError') {
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      return registration.pushManager.subscribe(options);
    }
    throw cause;
  }
}

/**
 * Asks for the permission and subscribes this browser. Has to run from a tap: browsers ignore
 * the permission request otherwise. Returns false when the person said no.
 */
export async function enableThisDevice(client: TypedSupabaseClient): Promise<boolean> {
  const { vapidKey } = readPushEnv();
  if (!vapidKey) throw new Error('Falta EXPO_PUBLIC_VAPID_PUBLIC_KEY en este build');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return false;
  const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  await navigator.serviceWorker.ready;
  const subscription = await subscribeWithKey(registration, vapidKey);
  try {
    await savePushSubscription(client, keysOf(subscription));
  } catch (cause) {
    // Without the server row there is nothing to send to: don't leave a half-enabled device.
    await subscription.unsubscribe();
    throw cause;
  }
  return true;
}

/** Turns push off for this device only: the server stops sending, and the browser forgets it. */
export async function disableThisDevice(client: TypedSupabaseClient): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await deletePushSubscription(client, subscription.endpoint);
  await subscription.unsubscribe();
}

/** Signing in again on a device that was already on: the server row follows the signed-in account. */
export async function resyncThisDevice(client: TypedSupabaseClient): Promise<void> {
  if (pushSupport(readPushEnv()) !== 'supported' || Notification.permission !== 'granted') return;
  const subscription = await currentSubscription();
  if (subscription) await savePushSubscription(client, keysOf(subscription));
}

/**
 * Signing out: this device must stop getting that account's notices (the lock screen would show
 * them to whoever holds the phone). The browser subscription stays so the same account gets it back.
 */
export async function forgetThisDevice(client: TypedSupabaseClient): Promise<void> {
  if (pushSupport(readPushEnv()) !== 'supported') return;
  const subscription = await currentSubscription();
  if (subscription) await deletePushSubscription(client, subscription.endpoint);
}
