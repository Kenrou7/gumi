import { sizes } from '@/design/tokens';

import { multilineFieldHeight } from './multilineField';

describe('multilineFieldHeight', () => {
  it('never goes below the three-line minimum', () => {
    expect(multilineFieldHeight(0)).toBe(sizes.fieldMultiline);
    expect(multilineFieldHeight(60)).toBe(sizes.fieldMultiline);
  });

  it('grows with the content, border included, rounding up', () => {
    expect(multilineFieldHeight(200)).toBe(204);
    expect(multilineFieldHeight(150.2)).toBe(155);
  });
});
