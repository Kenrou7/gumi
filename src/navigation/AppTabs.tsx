import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { useColors } from '@/design/ThemeProvider';
import { fonts, layout, type Palette } from '@/design/tokens';
import { canEnterArea, type AccessState } from '@/features/auth/accessState';
import { useAuth } from '@/features/auth/AuthProvider';

import {
  ALL_TABS,
  BUSINESS_ROUTE,
  EXPLORE_ROUTE,
  PROFILE_ROUTE,
  SETTINGS_ROUTE,
  TABS_BY_AREA,
  selectedTabFor,
  tabAreaFor,
  type AppTab,
} from './tabSets';
import { tabBarPositionFor } from './tabBarPlacement';

type IconName = ComponentProps<typeof Ionicons>['name'];

// The darker raspberry: the plain one drops to 4.1:1 over the side bar's active background.
/** The stock 25 px icon plus a label overflows the 49 px bar on phones and clips the text. */
const TAB_ICON_SIZE = 22;
const BOTTOM_BAR_HEIGHT = 64;

/**
 * The signed-in app frame: one tabs navigator for the student area, the teacher area, Explorar
 * and business links, so `/explorar` and `/<slug>` keep the person's tabs. The bar shows the
 * tabs of the current area; signed out it disappears and those pages show the public bar.
 */
export function AppTabs() {
  const { access } = useAuth();
  const { width } = useWindowDimensions();
  const position = tabBarPositionFor(width);
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <AreaTabBar {...props} access={access} />}
      screenOptions={{
        headerShown: false,
        // On Android the bar would ride up over the field being typed in.
        tabBarHideOnKeyboard: true,
        tabBarPosition: position,
        tabBarVariant: position === 'left' ? 'material' : 'uikit',
        tabBarActiveTintColor: colors.raspberryPressed,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarActiveBackgroundColor: position === 'left' ? colors.raspberrySoft : undefined,
        // Five teacher tabs share ~72 px each at 360 px: 12 px keeps "Solicitudes" on one line.
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 12, lineHeight: 16 },
        tabBarItemStyle: { minHeight: layout.minTouch },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderColor: colors.hairline,
          // The stock 49 px bar clips the label under the icon; this one also clears the home
          // indicator / gesture bar.
          ...(position === 'bottom' && {
            height: BOTTOM_BAR_HEIGHT + bottom,
            paddingTop: 6,
            paddingBottom: bottom,
          }),
        },
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Tabs.Protected guard={canEnterArea(access, 'alumno')}>
        {areaScreens('alumno/', colors)}
      </Tabs.Protected>
      <Tabs.Protected guard={canEnterArea(access, 'profe')}>
        {areaScreens('profe/', colors)}
      </Tabs.Protected>
      <Tabs.Screen name={PROFILE_ROUTE} options={tabOptions(findTab(PROFILE_ROUTE), colors)} />
      <Tabs.Screen name={SETTINGS_ROUTE} options={{ title: 'Ajustes' }} />
      <Tabs.Screen
        name={EXPLORE_ROUTE}
        options={tabOptions(findTab(EXPLORE_ROUTE), colors)}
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

function findTab(name: string): AppTab | undefined {
  return ALL_TABS.find((tab) => tab.name === name);
}

function areaScreens(prefix: string, colors: Palette) {
  return ALL_TABS.filter((tab) => tab.name.startsWith(prefix)).map((tab) => (
    <Tabs.Screen key={tab.name} name={tab.name} options={tabOptions(tab, colors)} />
  ));
}

function tabOptions(tab: AppTab | undefined, colors: Palette) {
  if (!tab) return {};
  return {
    title: tab.title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <Ionicons
        name={focused ? tab.icon : (`${tab.icon}-outline` as IconName)}
        color={focused ? colors.raspberryPressed : colors.inkSoft}
        size={TAB_ICON_SIZE}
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
