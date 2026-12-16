import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout } from '@/design/tokens';

import {
  TOAST_ACTION_DURATION_MS,
  TOAST_DURATION_MS,
  toastQueue,
  type Toast,
  type ToastActionButton,
  type ToastTone,
} from './toastQueue';

type ShowToast = (message: string, tone?: ToastTone, action?: ToastActionButton) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) {
    throw new Error('useToast must be used inside <ToastProvider>');
  }
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastQueue, []);
  const nextId = useRef(1);

  const show = useCallback<ShowToast>((message, tone = 'info', action) => {
    dispatch({ type: 'show', toast: { id: nextId.current++, message, tone, action } });
  }, []);
  const dismiss = useCallback((id: number) => dispatch({ type: 'dismiss', id }), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  const insets = useSafeAreaInsets();
  if (toasts.length === 0) return null;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center gap-2 px-4"
      style={{ top: insets.top + 12 }}
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </View>
  );
}

const TONE_CLASSES: Record<ToastTone, { box: string; text: string }> = {
  success: { box: 'bg-mintSoft border-mint', text: 'text-mint' },
  error: { box: 'bg-dangerSoft border-danger', text: 'text-danger' },
  info: { box: 'bg-surface border-ink', text: 'text-ink' },
};

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const duration = toast.action ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS[toast.tone];
    const timer = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.tone, toast.action, onDismiss]);

  const tone = TONE_CLASSES[toast.tone];

  return (
    <Pressable
      accessibilityRole={toast.tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion={toast.tone === 'error' ? 'assertive' : 'polite'}
      accessibilityHint="Tocá para cerrar"
      onPress={() => onDismiss(toast.id)}
      className={`w-full flex-row items-center rounded-button border-2 px-4 py-3 ${tone.box}`}
      style={{ maxWidth: layout.maxContentWidth / 1.5, minHeight: layout.minTouch }}
    >
      <Text className={`shrink font-bodyStrong text-small ${tone.text}`}>{toast.message}</Text>
      {toast.action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toast.action.label}
          onPress={() => {
            onDismiss(toast.id);
            toast.action?.onPress();
          }}
          className="ml-3 items-center justify-center px-2"
          style={{ minHeight: layout.minTouch }}
        >
          <Text className={`font-bodyBold text-small underline ${tone.text}`}>
            {toast.action.label}
          </Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}
