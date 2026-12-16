import type { MyBusiness } from './myBusinessesLogic';
import {
  defaultDirection,
  directionLabel,
  parseSort,
  serializeSort,
  sortMyBusinesses,
  toggleDirection,
  type MyBusinessesSort,
} from './myBusinessesSort';

function shop(name: string, credits: number): MyBusiness {
  return {
    businessId: name,
    slug: name.toLowerCase(),
    name,
    credits,
    upcomingBookings: 0,
    hasPrices: false,
    logoPath: null,
    address: null,
    nextExpiry: null,
  };
}

const names = (list: MyBusiness[]) => list.map((b) => b.name);
const shops = [
  shop('Yoga Sur', 0),
  shop('Árbol', 3),
  shop('Baile', 3),
  shop('Cerámica', 5),
  shop('Zen', 0),
];
const sorted = (sort: MyBusinessesSort) => names(sortMyBusinesses(shops, sort));

describe('sortMyBusinesses', () => {
  it('credits descending: most first, ties by name', () => {
    expect(sorted({ field: 'credits', direction: 'desc' })).toEqual([
      'Cerámica',
      'Árbol',
      'Baile',
      'Yoga Sur',
      'Zen',
    ]);
  });

  it('credits ascending: zeros on top, ties still by name A–Z', () => {
    expect(sorted({ field: 'credits', direction: 'asc' })).toEqual([
      'Yoga Sur',
      'Zen',
      'Árbol',
      'Baile',
      'Cerámica',
    ]);
  });

  it('name ascending ignores accents and case', () => {
    expect(sorted({ field: 'name', direction: 'asc' })).toEqual([
      'Árbol',
      'Baile',
      'Cerámica',
      'Yoga Sur',
      'Zen',
    ]);
  });

  it('name descending is Z to A', () => {
    expect(sorted({ field: 'name', direction: 'desc' })).toEqual([
      'Zen',
      'Yoga Sur',
      'Cerámica',
      'Baile',
      'Árbol',
    ]);
  });

  it('does not mutate the input', () => {
    const before = names(shops);
    sortMyBusinesses(shops, { field: 'name', direction: 'desc' });
    expect(names(shops)).toEqual(before);
  });

  it('orders by name when everyone has 0 credits', () => {
    const zeros = [shop('B', 0), shop('A', 0)];
    const desc = names(sortMyBusinesses(zeros, { field: 'credits', direction: 'desc' }));
    expect(desc).toEqual(['A', 'B']);
  });
});

describe('parseSort', () => {
  it('round-trips a saved order', () => {
    const sort: MyBusinessesSort = { field: 'name', direction: 'desc' };
    expect(parseSort(serializeSort(sort))).toEqual(sort);
  });

  it('reads the values saved by the first version', () => {
    expect(parseSort('most_credits')).toEqual({ field: 'credits', direction: 'desc' });
    expect(parseSort('least_credits')).toEqual({ field: 'credits', direction: 'asc' });
    expect(parseSort('name')).toEqual({ field: 'name', direction: 'asc' });
  });

  it('ignores anything else', () => {
    expect(parseSort(null)).toBeNull();
    expect(parseSort('nearest')).toBeNull();
    expect(parseSort('{"field":"nearest","direction":"asc"}')).toBeNull();
    expect(parseSort('{"field":"name","direction":"up"}')).toBeNull();
    expect(parseSort('null')).toBeNull();
  });
});

describe('direction helpers', () => {
  it('uses the natural direction per field and toggles', () => {
    expect(defaultDirection('credits')).toBe('desc');
    expect(defaultDirection('name')).toBe('asc');
    expect(toggleDirection('asc')).toBe('desc');
    expect(toggleDirection('desc')).toBe('asc');
  });

  it('describes the current order in the field words', () => {
    expect(directionLabel({ field: 'credits', direction: 'asc' })).toMatch(
      /menos créditos primero/,
    );
    expect(directionLabel({ field: 'name', direction: 'desc' })).toMatch(/de la Z a la A/);
  });
});
