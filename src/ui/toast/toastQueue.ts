export type ToastTone = 'success' | 'error' | 'info';

export type Toast = {
  id: number;
  message: string;
  tone: ToastTone;
};

export type ToastAction = { type: 'show'; toast: Toast } | { type: 'dismiss'; id: number };

/** More than this and the oldest toast makes room: stacking notifications hides content. */
export const MAX_VISIBLE_TOASTS = 3;

/** How long a toast stays on screen, in ms. Errors linger so they can be read. */
export const TOAST_DURATION_MS: Record<ToastTone, number> = {
  success: 3000,
  info: 4000,
  error: 6000,
};

export function toastQueue(state: readonly Toast[], action: ToastAction): Toast[] {
  switch (action.type) {
    case 'show':
      return [...state, action.toast].slice(-MAX_VISIBLE_TOASTS);
    case 'dismiss':
      return state.filter((toast) => toast.id !== action.id);
  }
}
