import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router/js-tabs';

import { useColors } from '@/design/ThemeProvider';
import { spacing } from '@/design/tokens';
import { canEnterArea } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';

import { AppNavBar } from './AppNavBar';
import { ALL_NAV_ITEMS, BUSINESS_ROUTE, NOTIFICATIONS_ROUTE, type NavItem } from './navModel';
import { NotificationBell } from './NotificationBell';
import { tabBarPositionFor } from './tabBarPlacement';

/**
 * The signed-in app frame: one tabs navigator for the student and teacher screens, Explorar
 * and business links, so `/explorar` and `/<slug>` keep the person's bar. Signed out the bar
 * disappears and those pages show the public bar.
 */
export function AppTabs() {
  const { access } = useAuth();
  const { width } = useWindowDimensions();
  const position = tabBarPositionFor(width);
  const colors = useColors();
  const ready = access.status === 'ready';

  return (
    <View className="flex-1 bg-canvas">
      {ready ? <BellOverlay /> : null}
      <Tabs
        backBehavior="history"
        tabBar={(props) => <AppNavBar {...props} access={access} position={position} />}
        screenOptions={{
          headerShown: false,
          tabBarPosition: position,
          sceneStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Tabs.Protected guard={canEnterArea(access, 'alumno')}>
          {screensUnder('alumno/')}
        </Tabs.Protected>
        <Tabs.Protected guard={canEnterArea(access, 'profe')}>
          {screensUnder('comercio/')}
        </Tabs.Protected>
        {ALL_NAV_ITEMS.filter((item) => !item.route.includes('/')).map(screenFor)}
        <Tabs.Screen name={BUSINESS_ROUTE} />
        <Tabs.Protected guard={ready}>
          <Tabs.Screen name={NOTIFICATIONS_ROUTE} options={{ title: 'Avisos' }} />
        </Tabs.Protected>
      </Tabs>
    </View>
  );
}

/**
 * The bell floats over the top-right corner so it takes no height: a strip above the screens
 * pushed every page (and the side rail) down. Inset from the edges so it doesn't hug the corner.
 */
function BellOverlay() {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      className="absolute z-10"
      style={{ top: insets.top + spacing[2], right: spacing[4] }}
    >
      <NotificationBell />
    </View>
  );
}

function screensUnder(prefix: string) {
  return ALL_NAV_ITEMS.filter((item) => item.route.startsWith(prefix)).map(screenFor);
}

function screenFor(item: NavItem) {
  return <Tabs.Screen key={item.route} name={item.route} options={{ title: item.title }} />;
}
