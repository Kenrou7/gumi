import { filterOptions } from './exploreFilters';

describe('filterOptions', () => {
  it('without a session only offers all shops', () => {
    expect(filterOptions(false).map((option) => option.id)).toEqual(['all']);
  });

  it('with a session offers my shops first and then all', () => {
    expect(filterOptions(true).map((option) => option.label)).toEqual(['Mis comercios', 'Todos']);
  });
});
