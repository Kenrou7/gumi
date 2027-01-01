import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { Role } from '@/features/auth/accessState';

import type { TabBarPosition } from './tabBarPlacement';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type NavItem = {
  /** Route name inside the `(app)` group (e.g. `alumno/index`, `explorar`). */
  route: string;
  title: string;
  icon: IconName;
};

/** Explorar and business links (`/<slug>`) live outside the role folders. */
export const EXPLORE_ROUTE = 'explorar';
export const BUSINESS_ROUTE = '[slug]';

/** The bell's list opens from the bell at the top, so it has no item on the bar. */
export const NOTIFICATIONS_ROUTE = 'avisos';

/** Perfil and Ajustes belong to the account, not to a role. */
export const PROFILE_ROUTE = 'perfil';
export const SETTINGS_ROUTE = 'ajustes';

export const STUDENT_HOME: NavItem = { route: 'alumno/index', title: 'Agenda', icon: 'calendar' };
export const TEACHER_HOME: NavItem = { route: 'comercio/index', title: 'Agenda', icon: 'calendar' };
const EXPLORE: NavItem = { route: EXPLORE_ROUTE, title: 'Comercios', icon: 'business' };

export const PROFILE: NavItem = { route: PROFILE_ROUTE, title: 'Perfil', icon: 'person-circle' };
export const SETTINGS: NavItem = { route: SETTINGS_ROUTE, title: 'Ajustes', icon: 'settings' };

/** The business's own data (name, prices, payment info…). */
export const SETUP_ROUTE = 'comercio/datos';
export const REQUESTS_ROUTE = 'comercio/solicitudes';
/** The teacher's list of whoever books: its title is the business's own word. */
export const BOOKERS_ROUTE = 'comercio/clientes';

/** What a teacher runs: grouped under "Mi comercio" so the bar stays short. */
export const BUSINESS_GROUP = {
  title: 'Mi comercio',
  /** On the phone bar "Mi comercio" gets cut at 360 px; the accessible name keeps the full one. */
  shortTitle: 'Comercio',
  icon: 'storefront' as IconName,
  items: [
    { route: REQUESTS_ROUTE, title: 'Solicitudes', icon: 'mail' },
    { route: BOOKERS_ROUTE, title: 'Clientes', icon: 'people' },
    { route: SETUP_ROUTE, title: 'Datos del comercio', icon: 'information-circle' },
  ] satisfies NavItem[],
};

export type NavLayout = {
  /** One tap away, in this order. */
  main: NavItem[];
  /** Shown as the "Mi comercio" group; only for teachers. */
  business: NavItem[] | null;
};

/**
 * One bar per account, no switching sides: a teacher keeps Comercios next to the Agenda
 * (which already holds the classes they take) and gets the business group on top of it.
 */
export function navFor(role: Role): NavLayout {
  if (role === 'profe') {
    return { main: [TEACHER_HOME, EXPLORE], business: BUSINESS_GROUP.items };
  }
  return { main: [STUDENT_HOME, EXPLORE], business: null };
}

/** The same bar with the bookers' item named in the business's word ("Clientes", "Alumnos"…). */
export function withBookersTitle(layout: NavLayout, title: string): NavLayout {
  if (!layout.business) return layout;
  return {
    ...layout,
    business: layout.business.map((item) =>
      item.route === BOOKERS_ROUTE ? { ...item, title } : item,
    ),
  };
}

/** Every route the bar can open, once, for declaring the navigator's screens. */
export const ALL_NAV_ITEMS: NavItem[] = [
  STUDENT_HOME,
  TEACHER_HOME,
  EXPLORE,
  ...BUSINESS_GROUP.items,
  PROFILE,
  SETTINGS,
];

/**
 * The bar item marked as current. A business page counts as Explorar; on phones Ajustes has
 * no item of its own (it opens from Perfil), on the side rail it does.
 */
export function selectedRouteFor(routeName: string, position: TabBarPosition): string {
  if (routeName === BUSINESS_ROUTE) return EXPLORE_ROUTE;
  if (routeName === SETTINGS_ROUTE && position === 'bottom') return PROFILE_ROUTE;
  return routeName;
}

export function isBusinessRoute(routeName: string): boolean {
  return BUSINESS_GROUP.items.some((item) => item.route === routeName);
}

/** Number on the "Mi comercio" bubble; null hides it. */
export function pendingBadgeText(count: number): string | null {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

/** Pending things per business item, by route: requests, and setup steps still missing. */
export type PendingByRoute = Record<string, number>;

export function pendingByRoute(requests: number, setupMissing = 0): PendingByRoute {
  return { [REQUESTS_ROUTE]: requests, [SETUP_ROUTE]: setupMissing };
}

/** The group's bubble is the sum of its items'. */
export function totalPending(byRoute: PendingByRoute): number {
  return Object.values(byRoute).reduce((sum, count) => sum + count, 0);
}

/** Accessible name with the count: the bubble is not only color, it is also said out loud. */
export function pendingLabel(title: string, pending: number): string {
  if (pending <= 0) return title;
  const noun = pending === 1 ? 'pendiente' : 'pendientes';
  return `${title}, ${pending} ${noun}`;
}

export function businessGroupLabel(pending: number): string {
  return pendingLabel(BUSINESS_GROUP.title, pending);
}
