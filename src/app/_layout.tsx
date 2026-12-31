import '../global.css';

import { Baloo2_700Bold, Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2';
import {
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';
import { useFonts } from 'expo-font';
import type { ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MotionProvider } from '@/design/MotionProvider';
import { ThemeProvider, useTheme } from '@/design/ThemeProvider';
import { AuthGate } from '@/features/auth/AuthGate';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { startInstallListener } from '@/features/install/installStore';
import { PushHost } from '@/features/push/PushHost';
import { initAnalytics } from '@/lib/analytics/analytics';
import { initMonitoring, reportError } from '@/lib/monitoring/sentry';
import { QueryProvider } from '@/lib/query/QueryProvider';
import { isChunkLoadError, reloadOnceForChunkError } from '@/lib/recovery/chunkRecovery';
import { EnvironmentBanner } from '@/ui/EnvironmentBanner';
import { ErrorScreen } from '@/ui/ErrorScreen';
import { ToastProvider } from '@/ui/toast/ToastProvider';
import { useWebPageIdentity } from '@/ui/useWebPageIdentity';

// Before anything renders, so errors while the app starts are reported too.
initMonitoring();
initAnalytics();
// Chrome sends the install event once, early: listen before any screen mounts.
startInstallListener();

/**
 * A screen that crashes lands here. A screen file that no longer exists (a Deploy happened while
 * the tab was open) reloads once to the same address; any other error, or a second failure,
 * shows our own screen. Every error is reported, the missing-file ones tagged to tell them apart.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const [reloading] = useState(() => reloadOnceForChunkError(error));
  useEffect(() => {
    reportError(error, isChunkLoadError(error) ? { kind: 'chunk-load' } : undefined);
  }, [error]);
  if (reloading) return null;
  return <ErrorScreen onRetry={retry} />;
}

/** Dark icons over the light canvas, light icons over the dark one. */
function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  useWebPageIdentity();
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  // A font that fails to load falls back to the system face; never block the app on it.
  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        <EnvironmentBanner />
        <MotionProvider>
          <ToastProvider>
            <AuthProvider>
              <QueryProvider>
                <AuthGate />
                <PushHost />
              </QueryProvider>
            </AuthProvider>
          </ToastProvider>
        </MotionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
