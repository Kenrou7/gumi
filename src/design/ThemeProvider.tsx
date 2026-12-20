import { vars } from 'nativewind';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Platform, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  DEFAULT_APPEARANCE,
  loadAppearance,
  saveAppearance,
  schemeForRender,
  type AppearancePreference,
} from './appearance';
import { paletteVars } from './colorVars';
import { palettes, type ColorScheme, type Palette } from './tokens';

type Theme = {
  preference: AppearancePreference;
  setPreference: (next: AppearancePreference) => void;
  scheme: ColorScheme;
  colors: Palette;
  /** Style that sets the color variables; Modals live outside the root view and need it too. */
  style: StyleProp<ViewStyle>;
};

/** Without a provider (component tests, isolated renders) the app looks as it always did: light. */
const LIGHT_THEME: Theme = {
  preference: DEFAULT_APPEARANCE,
  setPreference: () => {},
  scheme: 'light',
  colors: palettes.light,
  style: undefined,
};

const ThemeContext = createContext<Theme>(LIGHT_THEME);

/** Sets the palette for the whole tree: Tailwind classes read the variables, code reads `colors`. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<AppearancePreference>(DEFAULT_APPEARANCE);

  useEffect(() => {
    let stale = false;
    loadAppearance()
      .then((stored) => {
        if (!stale) setPreferenceState(stored);
      })
      .catch((error: unknown) => console.error('No se pudo leer la apariencia', error));
    return () => {
      stale = true;
    };
  }, []);

  const setPreference = useCallback((next: AppearancePreference) => {
    setPreferenceState(next);
    saveAppearance(next).catch((error: unknown) =>
      console.error('No se pudo guardar la apariencia', error),
    );
  }, []);

  const hydrated = useHydrated();
  const scheme = schemeForRender(preference, system, hydrated);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // Overscroll area and native form controls follow the scheme too.
    document.documentElement.style.backgroundColor = palettes[scheme].canvas;
    document.documentElement.style.colorScheme = scheme;
  }, [scheme]);

  const theme = useMemo<Theme>(
    () => ({
      preference,
      setPreference,
      scheme,
      colors: palettes[scheme],
      style: vars(paletteVars(scheme)),
    }),
    [preference, setPreference, scheme],
  );

  return (
    <ThemeContext.Provider value={theme}>
      <View className="flex-1" style={theme.style}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

const subscribeToNothing = () => () => {};

/**
 * False while React hydrates the prerendered web HTML (it renders with the server snapshot),
 * true right after and on native, which has nothing to hydrate.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** The active palette, for the few places that need a raw color (icons, navigation, charts). */
export function useColors(): Palette {
  return useTheme().colors;
}
