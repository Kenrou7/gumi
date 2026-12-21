import { useEffect } from 'react';
import { Platform } from 'react-native';

const PAGE_LANGUAGE = 'es-AR';
const DEFAULT_TITLE = 'Gumi';

/**
 * Web only: tells screen readers the page is in Spanish (the static shell says "en") and gives
 * the tab a title when no screen has set one. A custom +html shell would do this at build time
 * but hides the app's script bundle from the dev server, so it is set at runtime instead.
 */
export function useWebPageIdentity() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    document.documentElement.lang = PAGE_LANGUAGE;
    if (!document.title.trim()) document.title = DEFAULT_TITLE;
    // Installable app: the worker does nothing but make the browser offer "Instalar app".
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register('/sw.js')
        .catch((error) => console.error('No se pudo registrar el service worker', error));
    }
    if (process.env.EXPO_PUBLIC_ENV === 'development') {
      // Backs up robots.txt and the X-Robots-Tag header: the dev copy must not be indexed.
      const meta = document.createElement('meta');
      meta.name = 'robots';
      meta.content = 'noindex, nofollow';
      document.head.appendChild(meta);
    }
  }, []);
}
