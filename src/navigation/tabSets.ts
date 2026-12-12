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

const EXPLORE_TAB: AppTab = { name: EXPLORE_ROUTE, title: 'Explorar', icon: 'search' };

export const TABS_BY_AREA: Record<Role, AppTab[]> = {
  alumno: [
    { name: 'alumno/index', title: 'Clases', icon: 'calendar' },
    { name: 'alumno/turnos', title: 'Mis turnos', icon: 'ticket' },
    EXPLORE_TAB,
    { name: 'alumno/perfil', title: 'Perfil', icon: 'person-circle' },
  ],
  profe: [
    { name: 'profe/index', title: 'Agenda', icon: 'calendar' },
    { name: 'profe/solicitudes', title: 'Solicitudes', icon: 'mail' },
    { name: 'profe/alumnos', title: 'Alumnos', icon: 'people' },
    { name: 'profe/ajustes', title: 'Ajustes', icon: 'settings' },
    { name: 'profe/perfil', title: 'Perfil', icon: 'person-circle' },
    EXPLORE_TAB,
  ],
};

/** Every tab route once, for declaring the screens of the navigator. */
export const ALL_TABS: AppTab[] = [
  ...TABS_BY_AREA.alumno,
  ...TABS_BY_AREA.profe.filter((tab) => tab !== EXPLORE_TAB),
];

/**
 * Which set of tabs frames the current route. Inside a role folder its own tabs (a teacher can
 * also open the student area); on Explorar or a business page, the person's role. Without a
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
  return routeName === BUSINESS_ROUTE ? EXPLORE_ROUTE : routeName;
}
