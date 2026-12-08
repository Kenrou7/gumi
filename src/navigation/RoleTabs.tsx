import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { colors, fonts, layout } from '@/design/tokens';

import { tabBarPositionFor } from './tabBarPlacement';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type RoleTab = {
  /** Route file name inside the role folder (e.g. `index`, `turnos`). */
  name: string;
  title: string;
  icon: IconName;
};

const ACTIVE_TINT = colors.raspberry;
const INACTIVE_TINT = colors.inkSoft;

/** Shared navigation shell for the student and teacher areas. */
export function RoleTabs({ tabs }: { tabs: RoleTab[] }) {
  const { width } = useWindowDimensions();
  const position = tabBarPositionFor(width);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: position,
        tabBarVariant: position === 'left' ? 'material' : 'uikit',
        tabBarActiveTintColor: ACTIVE_TINT,
        tabBarInactiveTintColor: INACTIVE_TINT,
        tabBarActiveBackgroundColor: position === 'left' ? colors.raspberrySoft : undefined,
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 13 },
        tabBarItemStyle: { minHeight: layout.minTouch },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderColor: colors.hairline,
        },
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ size, focused }) => (
              <Ionicons
                name={focused ? tab.icon : (`${tab.icon}-outline` as IconName)}
                color={focused ? ACTIVE_TINT : INACTIVE_TINT}
                size={size}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
