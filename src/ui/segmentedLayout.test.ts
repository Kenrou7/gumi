import { pickSegmentedLayout } from './segmentedLayout';

describe('pickSegmentedLayout', () => {
  it('keeps the row until both widths are measured', () => {
    expect(pickSegmentedLayout(null, 500)).toBe('row');
    expect(pickSegmentedLayout(300, null)).toBe('row');
  });
  it('uses the row when the options fit, including an exact fit', () => {
    expect(pickSegmentedLayout(400, 300)).toBe('row');
    expect(pickSegmentedLayout(300, 300)).toBe('row');
  });
  it('switches to a list when they do not fit', () => {
    expect(pickSegmentedLayout(300, 301)).toBe('list');
  });
});
