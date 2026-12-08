import { layout } from '@/design/tokens';

import { tabBarPositionFor } from './tabBarPlacement';

describe('tabBarPositionFor', () => {
  it('uses bottom tabs on phones', () => {
    expect(tabBarPositionFor(390)).toBe('bottom');
  });

  it('switches to a side rail from the wide breakpoint on', () => {
    expect(tabBarPositionFor(layout.wideBreakpoint - 1)).toBe('bottom');
    expect(tabBarPositionFor(layout.wideBreakpoint)).toBe('left');
    expect(tabBarPositionFor(1440)).toBe('left');
  });
});
