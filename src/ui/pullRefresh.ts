/** Pull-to-refresh gesture logic, kept pure so it is tested apart from the visuals. */

/** Finger travel (px) needed to arm a refresh. */
export const PULL_THRESHOLD = 72;
/** The indicator never travels further than this, however far the finger goes. */
export const PULL_MAX_DISTANCE = 120;
/** The content follows the finger at half speed, so pulling feels elastic. */
const PULL_RESISTANCE = 0.5;
/** Scroll offsets this close to the top count as "at the top" (sub-pixel rounding). */
const TOP_TOLERANCE = 1;

export type PullPhase = 'idle' | 'pulling' | 'ready' | 'refreshing';

export type PullState = {
  phase: PullPhase;
  /** Where the finger went down; null when no gesture is being tracked. */
  startY: number | null;
  /** Indicator travel in px (already damped). */
  distance: number;
};

export type PullEvent =
  | { type: 'start'; y: number; scrollTop: number }
  | { type: 'move'; y: number; scrollTop: number }
  | { type: 'release' }
  | { type: 'done' };

export const INITIAL_PULL: PullState = { phase: 'idle', startY: null, distance: 0 };

export function dampedDistance(fingerTravel: number): number {
  return Math.min(Math.max(fingerTravel, 0) * PULL_RESISTANCE, PULL_MAX_DISTANCE);
}

/** How far the pull has armed the refresh, 0 (nothing) to 1 (release now refreshes). */
export function pullProgress(distance: number): number {
  return Math.min(Math.max(distance / dampedDistance(PULL_THRESHOLD), 0), 1);
}

export function isAtTop(scrollTop: number): boolean {
  return scrollTop <= TOP_TOLERANCE;
}

/** True when releasing in this state must run the refresh. */
export function shouldRefresh(state: PullState): boolean {
  return state.phase === 'ready';
}

export function pullReducer(state: PullState, event: PullEvent): PullState {
  // While loading, gestures are ignored: a second pull must not start a second load.
  if (state.phase === 'refreshing') {
    return event.type === 'done' ? INITIAL_PULL : state;
  }
  switch (event.type) {
    case 'start':
      return isAtTop(event.scrollTop) ? { ...INITIAL_PULL, startY: event.y } : INITIAL_PULL;
    case 'move': {
      if (state.startY === null) return state;
      const travel = event.y - state.startY;
      // Scrolled away from the top mid-gesture, or the finger went up: a plain scroll.
      if (!isAtTop(event.scrollTop) || travel <= 0) return INITIAL_PULL;
      return {
        phase: travel >= PULL_THRESHOLD ? 'ready' : 'pulling',
        startY: state.startY,
        distance: dampedDistance(travel),
      };
    }
    case 'release':
      return state.phase === 'ready'
        ? { phase: 'refreshing', startY: null, distance: dampedDistance(PULL_THRESHOLD) }
        : INITIAL_PULL;
    case 'done':
      return state;
  }
}

/** Status text for the indicator, announced to screen readers. */
export function pullStatusLabel(phase: PullPhase): string | null {
  switch (phase) {
    case 'pulling':
      return 'Tirá para actualizar';
    case 'ready':
      return 'Soltá para actualizar';
    case 'refreshing':
      return 'Actualizando';
    case 'idle':
      return null;
  }
}
