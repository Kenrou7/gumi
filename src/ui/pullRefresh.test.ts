import {
  INITIAL_PULL,
  PULL_MAX_DISTANCE,
  PULL_THRESHOLD,
  dampedDistance,
  pullProgress,
  pullReducer,
  pullStatusLabel,
  shouldRefresh,
  type PullEvent,
  type PullState,
} from './pullRefresh';

const run = (events: PullEvent[], from: PullState = INITIAL_PULL) =>
  events.reduce(pullReducer, from);

describe('pullReducer', () => {
  it('arms after pulling past the threshold at the top and refreshes on release', () => {
    const armed = run([
      { type: 'start', y: 100, scrollTop: 0 },
      { type: 'move', y: 100 + PULL_THRESHOLD, scrollTop: 0 },
    ]);
    expect(armed.phase).toBe('ready');
    expect(shouldRefresh(armed)).toBe(true);
    expect(pullReducer(armed, { type: 'release' }).phase).toBe('refreshing');
  });

  it('does not refresh on a short pull (below the threshold)', () => {
    const short = run([
      { type: 'start', y: 100, scrollTop: 0 },
      { type: 'move', y: 100 + PULL_THRESHOLD - 1, scrollTop: 0 },
    ]);
    expect(short.phase).toBe('pulling');
    expect(shouldRefresh(short)).toBe(false);
    expect(pullReducer(short, { type: 'release' })).toEqual(INITIAL_PULL);
  });

  it('ignores a gesture that starts away from the top', () => {
    const state = run([
      { type: 'start', y: 100, scrollTop: 240 },
      { type: 'move', y: 400, scrollTop: 240 },
    ]);
    expect(state).toEqual(INITIAL_PULL);
  });

  it('cancels when the content scrolls away from the top mid-gesture', () => {
    const state = run([
      { type: 'start', y: 100, scrollTop: 0 },
      { type: 'move', y: 300, scrollTop: 30 },
    ]);
    expect(state.phase).toBe('idle');
  });

  it('does not arm when the finger goes up', () => {
    const state = run([
      { type: 'start', y: 300, scrollTop: 0 },
      { type: 'move', y: 200, scrollTop: 0 },
    ]);
    expect(state).toEqual(INITIAL_PULL);
  });

  it('ignores new gestures while refreshing, and ends on done', () => {
    const refreshing = run([
      { type: 'start', y: 0, scrollTop: 0 },
      { type: 'move', y: 200, scrollTop: 0 },
      { type: 'release' },
    ]);
    expect(refreshing.phase).toBe('refreshing');
    const again = run(
      [
        { type: 'start', y: 0, scrollTop: 0 },
        { type: 'move', y: 300, scrollTop: 0 },
        { type: 'release' },
      ],
      refreshing,
    );
    expect(again).toEqual(refreshing);
    expect(shouldRefresh(again)).toBe(false);
    expect(pullReducer(again, { type: 'done' })).toEqual(INITIAL_PULL);
  });

  it('caps the indicator travel', () => {
    const state = run([
      { type: 'start', y: 0, scrollTop: 0 },
      { type: 'move', y: 5000, scrollTop: 0 },
    ]);
    expect(state.distance).toBe(PULL_MAX_DISTANCE);
  });

  it('ignores moves when no gesture was started', () => {
    expect(pullReducer(INITIAL_PULL, { type: 'move', y: 500, scrollTop: 0 })).toEqual(INITIAL_PULL);
  });
});

describe('pullStatusLabel', () => {
  it('describes every active phase and nothing when idle', () => {
    expect(pullStatusLabel('idle')).toBeNull();
    expect(pullStatusLabel('pulling')).toBe('Tirá para actualizar');
    expect(pullStatusLabel('ready')).toBe('Soltá para actualizar');
    expect(pullStatusLabel('refreshing')).toBe('Actualizando');
  });
});

describe('pullProgress', () => {
  it('goes from 0 to 1 as the pull reaches the threshold and never past it', () => {
    expect(pullProgress(0)).toBe(0);
    expect(pullProgress(dampedDistance(PULL_THRESHOLD) / 2)).toBeCloseTo(0.5);
    expect(pullProgress(dampedDistance(PULL_THRESHOLD))).toBe(1);
    expect(pullProgress(500)).toBe(1);
    expect(pullProgress(-10)).toBe(0);
  });
});
