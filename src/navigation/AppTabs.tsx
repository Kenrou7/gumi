import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { useColors } from '@/design/ThemeProvider';
import { canEnterArea } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';

import { AppNavBar } from './AppNavBar';
import { ALL_NAV_ITEMS, BUSINESS_ROUTE, type NavItem } from './navModel';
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

  return (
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
        {screensUnder('profe/')}
      </Tabs.Protected>
      {ALL_NAV_ITEMS.filter((item) => !item.route.includes('/')).map(screenFor)}
      <Tabs.Screen name={BUSINESS_ROUTE} />
    </Tabs>
  );
}

function screensUnder(prefix: string) {
  return ALL_NAV_ITEMS.filter((item) => item.route.startsWith(prefix)).map(screenFor);
}

function screenFor(item: NavItem) {
  return <Tabs.Screen key={item.route} name={item.route} options={{ title: item.title }} />;
}
