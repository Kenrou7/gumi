import type { Href } from 'expo-router';

import type { PendingBooking } from '@/features/publicBusiness/pendingBusiness';

export type Role = 'alumno' | 'profe';

export type AccessState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  // No profile yet: first sign-in (name and acceptance of the legal texts).
  | { status: 'needsOnboarding' }
  // Paused by the person: the only way forward is to reactivate (or sign out).
  | { status: 'deactivated' }
  // `role` is what the account can do: a teacher also studies, with the same bar.
  // `legalPending`: the legal texts changed since the person accepted. They keep their screen and
  // see a modal that can't be dismissed (`pledgeRequired`: owners also pledge about health data).
  | { status: 'ready'; role: Role; legalPending?: { pledgeRequired: boolean } };

/** Where a person belongs right now. `null` while we still don't know. */
export function homePathFor(state: AccessState): Href | null {
  switch (state.status) {
    case 'loading':
      return null;
    case 'signedOut':
      return '/';
    case 'needsOnboarding':
      return '/bienvenida';
    case 'deactivated':
      return '/reactivar';
    case 'ready':
      return state.role === 'profe' ? '/comercio' : '/alumno';
  }
}

/** Query parameter that asks a business page to finish booking that class. */
export const BOOK_PARAM = 'reservar';

/** The business creation flow (outside the tabs). */
export const CREATE_BUSINESS_PATH: Href = '/comercio/nuevo';

/**
 * What the account was about to do before it got ready: book from a business link, or (`'teach'`)
 * create its business, as answered at sign-up.
 */
export type PendingArrival = PendingBooking | 'teach' | null;

/**
 * Where to send someone who just got their account ready: to create their business if they said
 * they give classes, or back to the business link they came from, carrying the class they tried
 * to book.
 */
export function destinationFor(state: AccessState, home: Href, pending: PendingArrival): Href {
  if (state.status !== 'ready' || !pending) return home;
  if (pending === 'teach') return canCreateBusiness(state) ? CREATE_BUSINESS_PATH : home;
  const page = `/${pending.slug}`;
  return (
    pending.sessionId ? `${page}?${BOOK_PARAM}=${encodeURIComponent(pending.sessionId)}` : page
  ) as Href;
}

/**
 * Top-level routes anyone can open (business links, Explorar, the Botón de baja and de
 * arrepentimiento): never bounce them home. The baja pages sign in with the code and sign out
 * after deleting, and must stay put to show the ticket.
 */
const PUBLIC_SEGMENTS = new Set(['[slug]', 'explorar', 'baja', 'arrepentimiento']);

/** `segments` as given by `useSegments()`; layout groups like `(app)` don't count. */
export function isPublicRoute(segments: readonly string[]): boolean {
  const first = segments.find((segment) => !/^\(.*\)$/.test(segment));
  return first !== undefined && PUBLIC_SEGMENTS.has(first);
}

/** Only a signed-in person who isn't a teacher yet can open the business creation flow. */
export function canCreateBusiness(state: AccessState): boolean {
  return state.status === 'ready' && state.role === 'alumno';
}

/**
 * Where to go when the home changes (sign-in, sign-out, becoming a teacher). Perfil and Ajustes
 * belong to the person, not a role: a change there stays put (`null` = no navigation).
 */
export function homeChangeTarget(
  state: AccessState,
  segments: readonly string[],
  home: Href,
): Href | null {
  if (state.status !== 'ready') return home;
  // The last segment, so the old /profe/perfil-style addresses count too (they redirect on their own).
  const current = segments[segments.length - 1];
  if (current === 'perfil' || current === 'ajustes') return null;
  return home;
}

/**
 * On a cold load of a saved /perfil (or old /profe/perfil) link the router can land on the
 * default tab first and stay there. Returns the screen to go back to when the address said
 * Perfil or Ajustes but the router isn't there; null when nothing needs fixing.
 */
export function personalScreenToRestore(
  entry: readonly string[],
  live: readonly string[],
): Href | null {
  const wanted = entry[entry.length - 1];
  if (wanted !== 'perfil' && wanted !== 'ajustes') return null;
  return live[live.length - 1] === wanted ? null : `/${wanted}`;
}

/** The teacher area is for teachers only; the student area is open to any signed-in person. */
export function canEnterArea(state: AccessState, area: Role): boolean {
  if (state.status !== 'ready') return false;
  return area === 'alumno' || state.role === 'profe';
}
