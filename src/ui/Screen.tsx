import { useEffect, useRef } from 'react';
import type { ComponentProps, ComponentRef, ReactNode } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColors } from '@/design/ThemeProvider';
import { layout } from '@/design/tokens';

import { PullIndicator } from './PullIndicator';
import { usePullToRefresh } from './usePullToRefresh';

type ScreenProps = {
  children: ReactNode;
  /** Optional bar above the content (e.g. the public pages' navigation). */
  top?: ReactNode;
  /** Bar fixed below the scrolling content (e.g. the booking summary). */
  footer?: ReactNode;
  /** What "pull to refresh" reloads; by default every active query. */
  onRefresh?: () => Promise<unknown>;
  /** Turn the gesture off on screens that load no data (terms, privacy, login). */
  pullToRefresh?: boolean;
  /**
   * For screens that swap views inside the same Screen (list → checkout): each change of
   * `view` opens from the top. `rememberScroll` marks the view whose position is restored
   * when coming back to it (the list), so the person does not have to search again.
   */
  view?: string;
  rememberScroll?: boolean;
};

type FrameProps = Pick<ScreenProps, 'children' | 'top' | 'footer' | 'view' | 'rememberScroll'> & {
  scrollProps?: ComponentProps<typeof ScrollView>;
  overlay?: ReactNode;
};

/** Page container: lavender canvas, scrollable, content capped at a comfortable width. */
export function Screen({ pullToRefresh = true, onRefresh, ...frame }: ScreenProps) {
  // The gesture needs the query cache and toasts; screens without data skip it entirely.
  return pullToRefresh ? (
    <PullScreen onRefresh={onRefresh} {...frame} />
  ) : (
    <ScreenFrame {...frame} />
  );
}

function PullScreen({ onRefresh, ...frame }: Omit<ScreenProps, 'pullToRefresh'>) {
  const colors = useColors();
  const isWeb = Platform.OS === 'web';
  const pull = usePullToRefresh({ onRefresh, enabled: isWeb });

  return (
    <ScreenFrame
      {...frame}
      overlay={isWeb ? <PullIndicator state={pull.state} /> : null}
      scrollProps={{
        // Native uses the system control. react-native-web's has no gesture, so on web the
        // touch handlers do it (touch only: a mouse never triggers it).
        refreshControl: isWeb ? undefined : (
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={() => void pull.refresh()}
            tintColor={colors.raspberry}
            colors={[colors.raspberry]}
            accessibilityLabel="Actualizando"
          />
        ),
        scrollEventThrottle: 16,
        onScroll: pull.onScroll,
        onTouchStart: pull.onTouchStart,
        onTouchMove: pull.onTouchMove,
        onTouchEnd: pull.onTouchEnd,
        onTouchCancel: pull.onTouchEnd,
      }}
    />
  );
}

/** Opens each `view` from the top and gives back the saved position of a remembered one. */
function useViewScroll(view: string | undefined, rememberScroll: boolean | undefined) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const saved = useRef(new Map<string, number>());
  const current = useRef({ view, remember: rememberScroll });

  useEffect(() => {
    const previous = current.current;
    if (previous.view === view) return;
    if (previous.remember && previous.view !== undefined) {
      saved.current.set(previous.view, offset.current);
    }
    current.current = { view, remember: rememberScroll };
    const y = (view !== undefined && saved.current.get(view)) || 0;
    ref.current?.scrollTo({ y, animated: false });
  }, [view, rememberScroll]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  };
  return { ref, onScroll };
}

function ScreenFrame({
  children,
  top,
  footer,
  scrollProps,
  overlay,
  view,
  rememberScroll,
}: FrameProps) {
  const { ref: scrollRef, onScroll: trackScroll } = useViewScroll(view, rememberScroll);
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-canvas">
      <ScrollView
        ref={scrollRef}
        testID="screen-scroll"
        contentContainerClassName="grow items-center px-5 pb-12 pt-6"
        // The keyboard must not cover the field being typed in; taps on buttons still work
        // while it is open.
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        {...scrollProps}
        onScroll={(event) => {
          trackScroll(event);
          scrollProps?.onScroll?.(event);
        }}
        scrollEventThrottle={16}
      >
        <View className="w-full gap-6" style={{ maxWidth: layout.maxContentWidth }}>
          {top}
          {children}
        </View>
      </ScrollView>
      {overlay}
      {footer ? (
        <View className="items-center border-t border-hairline bg-surface px-5 py-3">
          <View className="w-full" style={{ maxWidth: layout.maxContentWidth }}>
            {footer}
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}
