// After a Deploy the open tab still asks for screen files (`/_expo/static/js/web/<name>-<hash>.js`)
// that no longer exist. The fix is one reload that lands on the screen the person was going to.

/** Messages browsers and Metro give when a lazily loaded screen file cannot be fetched or run. */
const CHUNK_ERROR =
  /loading (chunk|module)|chunkloaderror|dynamically imported module|importing a module script|failed to load bundle|unexpected token '?<'?/i;

/** Two failures this close together mean the new version fails too: show the error, don't loop. */
export const RELOAD_WINDOW_MS = 60_000;
export const RELOAD_STAMP_KEY = 'gumi.chunk-reload-at';

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return CHUNK_ERROR.test(message);
}

type StampStore = Pick<Storage, 'getItem' | 'setItem'>;

type ReloadContext = {
  error: unknown;
  /** `navigator.onLine`: offline, a reload would only land on the browser's error page. */
  online: boolean;
  store: StampStore;
  now: number;
};

/** True when the error is a missing screen file, we are online, and we did not just reload. */
export function shouldReloadForChunkError({ error, online, store, now }: ReloadContext): boolean {
  if (!online || !isChunkLoadError(error)) return false;
  const last = Number(store.getItem(RELOAD_STAMP_KEY));
  return !(Number.isFinite(last) && last > 0 && now - last < RELOAD_WINDOW_MS);
}

/**
 * Web only. Reloads once (keeps the URL, so the person ends up on the screen they chose) and
 * returns true; false means the caller must show the error screen.
 */
export function reloadOnceForChunkError(error: unknown): boolean {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') return false;
  const now = Date.now();
  const store = window.sessionStorage;
  if (!shouldReloadForChunkError({ error, online: navigator.onLine, store, now })) return false;
  store.setItem(RELOAD_STAMP_KEY, String(now));
  window.location.reload();
  return true;
}
