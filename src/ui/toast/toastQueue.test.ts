import { MAX_VISIBLE_TOASTS, toastQueue, type Toast } from './toastQueue';

const toast = (id: number): Toast => ({ id, message: `Mensaje ${id}`, tone: 'info' });

describe('toastQueue', () => {
  it('appends new toasts at the end', () => {
    const state = toastQueue([toast(1)], { type: 'show', toast: toast(2) });
    expect(state.map((t) => t.id)).toEqual([1, 2]);
  });

  it('drops the oldest toast when the limit is exceeded', () => {
    let state: Toast[] = [];
    for (let id = 1; id <= MAX_VISIBLE_TOASTS + 1; id++) {
      state = toastQueue(state, { type: 'show', toast: toast(id) });
    }
    expect(state).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(state[0]?.id).toBe(2);
  });

  it('dismisses only the matching toast', () => {
    const state = toastQueue([toast(1), toast(2)], { type: 'dismiss', id: 1 });
    expect(state.map((t) => t.id)).toEqual([2]);
  });

  it('ignores dismissing an unknown toast', () => {
    const initial = [toast(1)];
    expect(toastQueue(initial, { type: 'dismiss', id: 99 })).toEqual(initial);
  });
});
