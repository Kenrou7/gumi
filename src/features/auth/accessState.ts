import type { Href } from 'expo-router';

export type Role = 'alumno' | 'profe';

export type AccessState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'needsOnboarding' }
  | { status: 'ready'; role: Role };

/** Where a person belongs right now. `null` while we still don't know. */
export function homePathFor(state: AccessState): Href | null {
  switch (state.status) {
    case 'loading':
      return null;
    case 'signedOut':
      return '/';
    case 'needsOnboarding':
      return '/bienvenida';
    case 'ready':
      return state.role === 'profe' ? '/profe' : '/alumno';
  }
}

/** Where to send someone who just got their account ready: back to the business link they came from, if any. */
export function destinationFor(state: AccessState, home: Href, pendingSlug: string | null): Href {
  if (state.status === 'ready' && pendingSlug) return `/${pendingSlug}` as Href;
  return home;
}

/** Top-level routes anyone can open (business links, Explorar): never bounce them home. */
const PUBLIC_SEGMENTS = new Set(['[slug]', 'explorar']);

export function isPublicRoute(firstSegment: string | undefined): boolean {
  return firstSegment !== undefined && PUBLIC_SEGMENTS.has(firstSegment);
}

/** Only a signed-in person who isn't a teacher yet can open the business creation flow. */
export function canCreateBusiness(state: AccessState): boolean {
  return state.status === 'ready' && state.role === 'alumno';
}

/** The teacher area is for teachers only; the student area is open to any signed-in person. */
export function canEnterArea(state: AccessState, area: Role): boolean {
  if (state.status !== 'ready') return false;
  return area === 'alumno' || state.role === 'profe';
}
