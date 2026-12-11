import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { colors, fonts, layout } from '@/design/tokens';
import { canEnterArea, type AccessState } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';

import {
  ALL_TABS,
  BUSINESS_ROUTE,
  EXPLORE_ROUTE,
  TABS_BY_AREA,
  selectedTabFor,
  tabAreaFor,
  type AppTab,
} from './tabSets';
import { tabBarPositionFor } from './tabBarPlacement';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ACTIVE_TINT = colors.raspberry;
const INACTIVE_TINT = colors.inkSoft;

/**
 * The signed-in app frame: one tabs navigator for the student area, the teacher area, Explorar
 * and business links, so `/explorar` and `/<slug>` keep the person's tabs. The bar shows the
 * tabs of the current area; signed out it disappears and those pages show the public bar.
 */
export function AppTabs() {
  const { access } = useAuth();
  const { width } = useWindowDimensions();
  const position = tabBarPositionFor(width);

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <AreaTabBar {...props} access={access} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: position,
        tabBarVariant: position === 'left' ? 'material' : 'uikit',
        tabBarActiveTintColor: ACTIVE_TINT,
        tabBarInactiveTintColor: INACTIVE_TINT,
        tabBarActiveBackgroundColor: position === 'left' ? colors.raspberrySoft : undefined,
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 13 },
        tabBarItemStyle: { minHeight: layout.minTouch },
        tabBarStyle: { backgroundColor: colors.surface, borderColor: colors.hairline },
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Tabs.Protected guard={canEnterArea(access, 'alumno')}>
        {areaScreens('alumno/')}
      </Tabs.Protected>
      <Tabs.Protected guard={canEnterArea(access, 'profe')}>{areaScreens('profe/')}</Tabs.Protected>
      <Tabs.Screen
        name={EXPLORE_ROUTE}
        options={tabOptions(ALL_TABS.find((tab) => tab.name === EXPLORE_ROUTE))}
        listeners={({ navigation }) => ({
          // On a business page the bar already marks Explorar, so the tab bar ignores the press.
          tabPress: () => {
            if (!navigation.isFocused()) navigation.navigate(EXPLORE_ROUTE);
          },
        })}
      />
      <Tabs.Screen name={BUSINESS_ROUTE} />
    </Tabs>
  );
}

function areaScreens(prefix: string) {
  return ALL_TABS.filter((tab) => tab.name.startsWith(prefix)).map((tab) => (
    <Tabs.Screen key={tab.name} name={tab.name} options={tabOptions(tab)} />
  ));
}

function tabOptions(tab: AppTab | undefined) {
  if (!tab) return {};
  return {
    title: tab.title,
    tabBarIcon: ({ size, focused }: { size: number; focused: boolean }) => (
      <Ionicons
        name={focused ? tab.icon : (`${tab.icon}-outline` as IconName)}
        color={focused ? ACTIVE_TINT : INACTIVE_TINT}
        size={size}
      />
    ),
  };
}

/** The stock tab bar, limited to the current area's tabs and with the right one marked. */
function AreaTabBar({ access, state, ...rest }: BottomTabBarProps & { access: AccessState }) {
  const current = state.routes[state.index]?.name ?? '';
  const area = tabAreaFor(access, current);
  if (!area) return null;
  const routes = TABS_BY_AREA[area].flatMap(
    (tab) => state.routes.find((route) => route.name === tab.name) ?? [],
  );
  const index = routes.findIndex((route) => route.name === selectedTabFor(current));
  if (index < 0) return null;
  return <BottomTabBar {...rest} state={{ ...state, routes, index }} />;
}
