import { filterOptions } from './exploreFilters';

describe('filterOptions', () => {
  it('without a session only offers all shops', () => {
    expect(filterOptions(false).map((option) => option.id)).toEqual(['all']);
  });

  it('with a session also offers my shops', () => {
    expect(filterOptions(true).map((option) => option.id)).toEqual(['all', 'mine']);
  });
});
