import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { AccessState, Role } from '@/features/auth/accessState';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type AppTab = {
  /** Route name inside the `(app)` group (e.g. `alumno/index`, `explorar`). */
  name: string;
  title: string;
  icon: IconName;
};

/** Explorar and business links (`/<slug>`) live outside the role folders but inside their tabs. */
export const EXPLORE_ROUTE = 'explorar';
export const BUSINESS_ROUTE = '[slug]';

/** Perfil and Ajustes belong to the account, not to a side: one route whichever side is in use. */
export const PROFILE_ROUTE = 'perfil';
export const SETTINGS_ROUTE = 'ajustes';

const PROFILE_TAB: AppTab = { name: PROFILE_ROUTE, title: 'Perfil', icon: 'person-circle' };
/** The teacher's business. Not "Mi comercio": the side switch already uses that name. */
const BUSINESS_TAB: AppTab = { name: 'profe/comercio', title: 'Comercio', icon: 'storefront' };
const EXPLORE_TAB: AppTab = { name: EXPLORE_ROUTE, title: 'Explorar', icon: 'search' };

export const TABS_BY_AREA: Record<Role, AppTab[]> = {
  alumno: [
    { name: 'alumno/index', title: 'Clases', icon: 'calendar' },
    { name: 'alumno/turnos', title: 'Mis turnos', icon: 'ticket' },
    EXPLORE_TAB,
    PROFILE_TAB,
  ],
  profe: [
    { name: 'profe/index', title: 'Agenda', icon: 'calendar' },
    { name: 'profe/solicitudes', title: 'Solicitudes', icon: 'mail' },
    { name: 'profe/alumnos', title: 'Alumnos', icon: 'people' },
    BUSINESS_TAB,
    PROFILE_TAB,
    EXPLORE_TAB,
  ],
};

/** Every tab route once, for declaring the screens of the navigator. */
export const ALL_TABS: AppTab[] = [
  ...TABS_BY_AREA.alumno,
  ...TABS_BY_AREA.profe.filter((tab) => tab !== EXPLORE_TAB && tab !== PROFILE_TAB),
];

/**
 * Which set of tabs frames the current route. Inside a role folder its own tabs (a teacher can
 * also open the student area); on Perfil, Ajustes, Explorar or a business page, the side in use. Without a
 * ready session there are no tabs: those pages show the public bar instead.
 */
export function tabAreaFor(access: AccessState, routeName: string): Role | null {
  if (access.status !== 'ready') return null;
  if (routeName.startsWith('alumno/')) return 'alumno';
  if (routeName.startsWith('profe/')) return 'profe';
  return access.area;
}

/** The tab marked as current: a business page counts as part of Explorar. */
export function selectedTabFor(routeName: string): string {
  if (routeName === BUSINESS_ROUTE) return EXPLORE_ROUTE;
  // Ajustes opens from Perfil and has no tab of its own.
  if (routeName === SETTINGS_ROUTE) return PROFILE_ROUTE;
  return routeName;
}
