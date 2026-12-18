import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { GestureResponderEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { useToast } from './toast/ToastProvider';
import { INITIAL_PULL, pullReducer, shouldRefresh, type PullState } from './pullRefresh';

type Options = {
  /** Custom refresh; by default every active query is refetched. */
  onRefresh?: () => Promise<unknown>;
  enabled: boolean;
};

export type PullToRefresh = {
  state: PullState;
  /** True while a refresh runs (drives the native RefreshControl). */
  refreshing: boolean;
  /** Runs the refresh (native control or end of the web gesture). */
  refresh: () => Promise<void>;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onTouchStart: (event: GestureResponderEvent) => void;
  onTouchMove: (event: GestureResponderEvent) => void;
  onTouchEnd: () => void;
};

/** On web the native event is the DOM TouchEvent (no `pageY`); on native it carries `pageY`. */
function touchY(event: GestureResponderEvent): number {
  return event.nativeEvent.touches?.[0]?.pageY ?? event.nativeEvent.pageY;
}

/** Wires the pure gesture reducer to touch events, the scroll offset and the data reload. */
export function usePullToRefresh({ onRefresh, enabled }: Options): PullToRefresh {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [state, dispatch] = useReducer(pullReducer, INITIAL_PULL);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const scrollTop = useRef(0);
  const running = useRef(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setLoading(true);
    try {
      await (onRefresh
        ? onRefresh()
        : queryClient.refetchQueries({ type: 'active' }, { throwOnError: true }));
    } catch (error) {
      console.error('No se pudo actualizar la pantalla', error);
      showToast('No pudimos actualizar. Probá de nuevo.', 'error');
    } finally {
      running.current = false;
      setLoading(false);
      dispatch({ type: 'done' });
    }
  }, [onRefresh, queryClient, showToast]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollTop.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onTouchStart = useCallback(
    (event: GestureResponderEvent) => {
      if (!enabled) return;
      dispatch({ type: 'start', y: touchY(event), scrollTop: scrollTop.current });
    },
    [enabled],
  );

  const onTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (!enabled) return;
      dispatch({ type: 'move', y: touchY(event), scrollTop: scrollTop.current });
    },
    [enabled],
  );

  const onTouchEnd = useCallback(() => {
    if (!enabled) return;
    const armed = shouldRefresh(stateRef.current);
    dispatch({ type: 'release' });
    if (armed) void refresh();
  }, [enabled, refresh]);

  return {
    state,
    refreshing: loading,
    refresh,
    onScroll,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
  };
}
