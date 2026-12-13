import type { Href } from 'expo-router';

import type { AccessState } from '@/features/auth/accessState';

export type NavAction = { label: string; href: Href };

export type PublicNav = {
  /** Where the brand takes you. */
  home: Href;
  /** The way into the app: sign in or finish the profile. */
  primary: NavAction | null;
};

/**
 * Bar of the public pages (Explorar, business links) for someone without a ready account.
 * `null` once signed in: then those pages sit inside the role tabs (see AppTabs).
 */
export function publicNavFor(access: AccessState): PublicNav | null {
  switch (access.status) {
    case 'loading':
      return { home: '/', primary: null };
    case 'signedOut':
      return { home: '/', primary: { label: 'Ingresar', href: '/ingresar' } };
    case 'needsOnboarding':
      return { home: '/bienvenida', primary: { label: 'Completar perfil', href: '/bienvenida' } };
    case 'deactivated':
      return { home: '/reactivar', primary: { label: 'Reactivar cuenta', href: '/reactivar' } };
    case 'ready':
      return null;
  }
}
