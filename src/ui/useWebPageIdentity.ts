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
  }, []);
}
