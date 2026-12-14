import type { BottomTabBarProps } from 'expo-router/js-tabs';

import type { ProfileBadge } from '@/features/account/accountApi';
import type { AccessState } from '@/features/auth/accessState';
import { usePendingCount } from '@/features/teacher/usePendingCount';

import { BottomNavBar } from './BottomNavBar';
import { PROFILE_ROUTE, navFor, selectedRouteFor, type NavLayout } from './navModel';
import { SideNavRail } from './SideNavRail';
import type { TabBarPosition } from './tabBarPlacement';
import { useProfileBadge } from './useProfileBadge';

/** What both bar shapes need to draw themselves. */
export type NavBarModel = {
  nav: NavLayout;
  /** Route name of the screen in view. */
  current: string;
  /** Route of the item to mark (a business page marks Explorar, and so on). */
  selected: string;
  pending: number;
  profile: ProfileBadge;
  go: (route: string) => void;
};

type Props = Pick<BottomTabBarProps, 'state' | 'navigateToTab' | 'insets'> & {
  access: AccessState;
  position: TabBarPosition;
};

/**
 * The signed-in navigation: a side rail on wide windows, a bottom bar on phones. Same items
 * on every screen of the account (no switching sides); hidden without a ready session, where
 * the public bar takes over.
 */
export function AppNavBar({ state, navigateToTab, insets, access, position }: Props) {
  const current = state.routes[state.index]?.name ?? '';
  const ready = access.status === 'ready';
  const teacher = ready && access.role === 'profe';
  const pending = usePendingCount(teacher, current);
  const profile = useProfileBadge(current === PROFILE_ROUTE);
  if (!ready) return null;

  const model: NavBarModel = {
    nav: navFor(access.role),
    current,
    selected: selectedRouteFor(current, position),
    pending,
    profile,
    go: (route) => {
      // Only screens the account may open are in the state (the rest are guarded out).
      const key = state.routes.find((candidate) => candidate.name === route)?.key;
      if (key) navigateToTab(key);
    },
  };
  return position === 'left' ? (
    <SideNavRail model={model} insets={insets} />
  ) : (
    <BottomNavBar model={model} insets={insets} />
  );
}
