import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo } from 'react-native';

import {
  DEFAULT_MOTION,
  loadMotion,
  resolveReducedMotion,
  saveMotion,
  type MotionPreference,
} from './motion';

type Motion = {
  preference: MotionPreference;
  setPreference: (next: MotionPreference) => void;
  /** Resolved: skip animations (modal slides and fades). */
  reduced: boolean;
};

/** Without a provider (component tests) animations stay as they always were. */
const FULL_MOTION: Motion = { preference: DEFAULT_MOTION, setPreference: () => {}, reduced: false };

const MotionContext = createContext<Motion>(FULL_MOTION);

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let stale = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!stale) setReduced(enabled);
      })
      .catch((error: unknown) => console.error('No se pudo leer "reducir movimiento"', error));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      stale = true;
      subscription.remove();
    };
  }, []);
  return reduced;
}

/** Says whether animations should run: the person's choice, or the system's when left on auto. */
export function MotionProvider({ children }: { children: ReactNode }) {
  const system = useSystemReducedMotion();
  const [preference, setPreferenceState] = useState<MotionPreference>(DEFAULT_MOTION);

  useEffect(() => {
    let stale = false;
    loadMotion()
      .then((stored) => {
        if (!stale) setPreferenceState(stored);
      })
      .catch((error: unknown) =>
        console.error('No se pudo leer la preferencia de animaciones', error),
      );
    return () => {
      stale = true;
    };
  }, []);

  const setPreference = useCallback((next: MotionPreference) => {
    setPreferenceState(next);
    saveMotion(next).catch((error: unknown) =>
      console.error('No se pudo guardar la preferencia de animaciones', error),
    );
  }, []);

  const value = useMemo<Motion>(
    () => ({ preference, setPreference, reduced: resolveReducedMotion(preference, system) }),
    [preference, setPreference, system],
  );
  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion(): Motion {
  return useContext(MotionContext);
}
