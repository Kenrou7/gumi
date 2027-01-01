import type { BottomTabBarProps } from 'expo-router/js-tabs';

import type { ProfileBadge } from '@/features/account/accountApi';
import type { AccessState } from '@/features/auth/accessState';
import { missingSteps } from '@/features/readiness/readinessLogic';
import { useReadiness } from '@/features/readiness/useReadiness';
import { useOwnVocabulary } from '@/features/vocabulary/useOwnVocabulary';
import { capitalize } from '@/features/vocabulary/vocabulary';
import { usePendingCount } from '@/features/teacher/usePendingCount';

import { BottomNavBar } from './BottomNavBar';
import {
  PROFILE_ROUTE,
  navFor,
  pendingByRoute,
  selectedRouteFor,
  totalPending,
  withBookersTitle,
  type NavLayout,
  type PendingByRoute,
} from './navModel';
import { SideNavRail } from './SideNavRail';
import type { TabBarPosition } from './tabBarPlacement';
import { useProfileBadge } from './useProfileBadge';

/** What both bar shapes need to draw themselves. */
/** Unknown yet counts as nothing missing: the bubble is only a hint. */
const ALL_DONE = { hasClasses: true, hasPrice: true, hasPayment: true };

export type NavBarModel = {
  nav: NavLayout;
  /** Route name of the screen in view. */
  current: string;
  /** Route of the item to mark (a business page marks Explorar, and so on). */
  selected: string;
  /** Pending things per business item; the group's bubble is their sum. */
  pendingByRoute: PendingByRoute;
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
  const setupMissing = missingSteps(useReadiness(teacher) ?? ALL_DONE).length;
  const byRoute = pendingByRoute(usePendingCount(teacher), setupMissing);
  const profile = useProfileBadge(current === PROFILE_ROUTE);
  const { booker } = useOwnVocabulary(teacher);
  if (!ready) return null;

  const model: NavBarModel = {
    nav: withBookersTitle(navFor(access.role), capitalize(booker.plural)),
    current,
    selected: selectedRouteFor(current, position),
    pendingByRoute: byRoute,
    pending: totalPending(byRoute),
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
