import { layout } from '@/design/tokens';

export type TabBarPosition = 'bottom' | 'left';

/** Bottom tabs on phones; a side rail on wide windows so content keeps a comfortable width. */
export function tabBarPositionFor(windowWidth: number): TabBarPosition {
  return windowWidth >= layout.wideBreakpoint ? 'left' : 'bottom';
}
