import { sizes } from '@/design/tokens';

import { multilineFieldHeight, nextMultilineFieldHeight } from './multilineField';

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

describe('nextMultilineFieldHeight', () => {
  it('starts from the content height', () => {
    expect(nextMultilineFieldHeight(undefined, 200)).toBe(204);
  });

  it('grows when the content overflows', () => {
    expect(nextMultilineFieldHeight(204, 250)).toBe(254);
  });

  it('keeps its height on 1-px rounding jitter, so it settles', () => {
    expect(nextMultilineFieldHeight(204, 201)).toBe(204);
    expect(nextMultilineFieldHeight(204, 199.4)).toBe(204);
  });

  it('never shrinks below a height it already reached', () => {
    expect(nextMultilineFieldHeight(254, 120)).toBe(254);
  });
});
