import type { Href } from 'expo-router';

import type { AccessState } from '@/features/auth/accessState';

/** Which public page the bar sits on: Explorar doesn't link to itself. */
export type PublicPage = 'explore' | 'business';

export type NavAction = { label: string; href: Href };

export type PublicNav = {
  /** Where the brand takes you. */
  home: Href;
  explore: NavAction | null;
  /** The main way out: sign in, finish the profile, or back to your area. */
  primary: NavAction | null;
};

/**
 * Links of the bar on public pages (Explorar, business links). Those pages live outside the
 * role tabs, so without this a signed-in person had no way back to their area.
 */
export function publicNavFor(access: AccessState, page: PublicPage): PublicNav {
  const explore: NavAction | null =
    page === 'explore' ? null : { label: 'Explorar', href: exploreHrefFor(access) };
  switch (access.status) {
    case 'loading':
      return { home: '/', explore, primary: null };
    case 'signedOut':
      return { home: '/', explore, primary: { label: 'Ingresar', href: '/ingresar' } };
    case 'needsOnboarding':
      return {
        home: '/bienvenida',
        explore,
        primary: { label: 'Completar perfil', href: '/bienvenida' },
      };
    case 'ready':
      return access.role === 'profe'
        ? { home: '/profe', explore, primary: { label: 'Mi panel', href: '/profe' } }
        : { home: '/alumno', explore, primary: { label: 'Mis clases', href: '/alumno' } };
  }
}

/** A student explores inside their tabs; everyone else uses the public page. */
function exploreHrefFor(access: AccessState): Href {
  return access.status === 'ready' && access.role === 'alumno' ? '/alumno/explorar' : '/explorar';
}
