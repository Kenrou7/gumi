import type { AccessState } from '@/features/auth/accessState';

/** What tapping "Reservar" has to do first, given who is looking at the page. */
export type BookAction = 'wait' | 'login' | 'onboarding' | 'join';

export function bookActionFor(access: AccessState): BookAction {
  switch (access.status) {
    case 'loading':
      return 'wait';
    case 'signedOut':
      return 'login';
    case 'needsOnboarding':
      return 'onboarding';
    case 'ready':
      return 'join';
  }
}
