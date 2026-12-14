import type { Href } from 'expo-router';

import type { PendingBooking } from '@/features/publicBusiness/pendingBusiness';

export type Role = 'alumno' | 'profe';

export type AccessState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'needsOnboarding' }
  // Paused by the person: the only way forward is to reactivate (or sign out).
  | { status: 'deactivated' }
  // `role` is what the account can do (a teacher also studies); `area` is the side it is using.
  | { status: 'ready'; role: Role; area: Role };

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
      return state.area === 'profe' ? '/profe' : '/alumno';
  }
}

/** Query parameter that asks a business page to finish booking that class. */
export const BOOK_PARAM = 'reservar';

/**
 * Where to send someone who just got their account ready: back to the business link they came
 * from, if any, carrying the class they tried to book.
 */
export function destinationFor(
  state: AccessState,
  home: Href,
  pending: PendingBooking | null,
): Href {
  if (state.status !== 'ready' || !pending) return home;
  const page = `/${pending.slug}`;
  return (
    pending.sessionId ? `${page}?${BOOK_PARAM}=${encodeURIComponent(pending.sessionId)}` : page
  ) as Href;
}

/** Top-level routes anyone can open (business links, Explorar): never bounce them home. */
const PUBLIC_SEGMENTS = new Set(['[slug]', 'explorar']);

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
 * Where to go when the home changes (sign-in, sign-out, switching side). Perfil and Ajustes
 * belong to the person, not a side: switching side there stays put (`null` = no navigation).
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

/** The area to open: the remembered one if the account may enter it, else its own role's. */
export function resolveArea(role: Role, remembered: Role | null): Role {
  return role === 'profe' && remembered === 'alumno' ? 'alumno' : role;
}

/** Narrows whatever was stored to an area (storage can hold anything). */
export function parseArea(raw: string | null): Role | null {
  return raw === 'alumno' || raw === 'profe' ? raw : null;
}

/** The teacher area is for teachers only; the student area is open to any signed-in person. */
export function canEnterArea(state: AccessState, area: Role): boolean {
  if (state.status !== 'ready') return false;
  return area === 'alumno' || state.role === 'profe';
}
