import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { installAction, type InstallAction } from './installLogic';

/** The event type is not in lib.dom: Chrome and Edge send it, Safari and Firefox do not. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let promptEvent: BeforeInstallPromptEvent | null = null;
let installed = false;
let started = false;
let snapshot: InstallAction = 'hidden';
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function compute(): InstallAction {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'hidden';
  return installAction({
    isWeb: true,
    standalone: isStandalone(),
    installed,
    hasPromptEvent: promptEvent !== null,
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
  });
}

function refresh() {
  snapshot = compute();
  listeners.forEach((listener) => listener());
}

/**
 * Listens from app start: Chrome fires `beforeinstallprompt` early and only once, so waiting for
 * the Perfil screen to mount would miss it. Called from the root layout.
 */
export function startInstallListener(): void {
  if (started || Platform.OS !== 'web' || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    refresh();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', refresh);
  refresh();
}

/** Opens the browser's own install dialog. The saved event is single-use. */
export async function promptInstall(): Promise<void> {
  const event = promptEvent;
  if (!event) return;
  promptEvent = null;
  try {
    await event.prompt();
    await event.userChoice;
  } finally {
    refresh();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallAction(): InstallAction {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => 'hidden',
  );
}
