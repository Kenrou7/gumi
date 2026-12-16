import type { MyBusiness } from './myBusinessesLogic';
import { parseSort, sortMyBusinesses } from './myBusinessesSort';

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

describe('sortMyBusinesses', () => {
  it('puts the most credits first and breaks ties by name', () => {
    expect(names(sortMyBusinesses(shops, 'most_credits'))).toEqual([
      'Cerámica',
      'Árbol',
      'Baile',
      'Yoga Sur',
      'Zen',
    ]);
  });

  it('puts the least credits first (zeros on top) and breaks ties by name', () => {
    expect(names(sortMyBusinesses(shops, 'least_credits'))).toEqual([
      'Yoga Sur',
      'Zen',
      'Árbol',
      'Baile',
      'Cerámica',
    ]);
  });

  it('sorts by name ignoring accents and case', () => {
    expect(names(sortMyBusinesses(shops, 'name'))).toEqual([
      'Árbol',
      'Baile',
      'Cerámica',
      'Yoga Sur',
      'Zen',
    ]);
  });

  it('does not mutate the input', () => {
    const before = names(shops);
    sortMyBusinesses(shops, 'name');
    expect(names(shops)).toEqual(before);
  });

  it('orders by name when everyone has 0 credits', () => {
    const zeros = [shop('B', 0), shop('A', 0)];
    expect(names(sortMyBusinesses(zeros, 'most_credits'))).toEqual(['A', 'B']);
  });
});

describe('parseSort', () => {
  it('accepts known orders and ignores anything else', () => {
    expect(parseSort('name')).toBe('name');
    expect(parseSort('nearest')).toBeNull();
    expect(parseSort(null)).toBeNull();
  });
});
