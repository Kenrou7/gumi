import type { ExploreBusiness } from './exploreApi';
import { appendPage, flavorFor, upcomingClassesLabel } from './exploreLogic';

function shop(slug: string): ExploreBusiness {
  return {
    slug,
    name: slug,
    description: '',
    address: '',
    upcomingClasses: 0,
    logoPath: null,
    location: null,
    featured: false,
  };
}

describe('appendPage', () => {
  it('keeps loading while pages come full', () => {
    const list = appendPage([], [shop('a'), shop('b')], 2);
    expect(list.items.map((s) => s.slug)).toEqual(['a', 'b']);
    expect(list.hasMore).toBe(true);
  });

  it('stops after a short page', () => {
    expect(appendPage([shop('a')], [shop('b')], 2).hasMore).toBe(false);
    expect(appendPage([shop('a')], [], 2).hasMore).toBe(false);
  });

  it('skips shops already shown (a new one shifted the pages)', () => {
    const list = appendPage([shop('a'), shop('b')], [shop('b'), shop('c')], 2);
    expect(list.items.map((s) => s.slug)).toEqual(['a', 'b', 'c']);
  });
});

describe('flavorFor', () => {
  it('is stable for a slug and varies across slugs', () => {
    expect(flavorFor('yoga-nandu')).toBe(flavorFor('yoga-nandu'));
    const flavors = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(flavorFor));
    expect(flavors.size).toBeGreaterThan(1);
  });
});

describe('upcomingClassesLabel', () => {
  it.each([
    [0, 'Sin horarios esta semana'],
    [1, '1 horario esta semana'],
    [5, '5 horarios esta semana'],
  ])('%i → %s', (count, label) => {
    expect(upcomingClassesLabel(count)).toBe(label);
  });
});
