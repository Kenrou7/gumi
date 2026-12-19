import { distanceKm, distanceLabel, formatDistance, sortByDistance } from './nearbyLogic';

const OBELISCO = { latitude: -34.60372, longitude: -58.38159 };
const PLAZA_ITALIA = { latitude: -34.5806, longitude: -58.4204 };
const LA_PLATA = { latitude: -34.92145, longitude: -57.95453 };

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(OBELISCO, OBELISCO)).toBe(0);
  });

  it('matches known distances in Buenos Aires', () => {
    expect(distanceKm(OBELISCO, PLAZA_ITALIA)).toBeCloseTo(4.4, 0);
    // Worked by hand: 35.4 km north-south and 39 km east-west → ≈ 52.7 km.
    expect(distanceKm(OBELISCO, LA_PLATA)).toBeCloseTo(52.6, 0);
  });

  it('is the same in both directions', () => {
    expect(distanceKm(OBELISCO, LA_PLATA)).toBeCloseTo(distanceKm(LA_PLATA, OBELISCO), 10);
  });
});

describe('formatDistance', () => {
  it('does not claim precision under 100 m', () => {
    expect(formatDistance(0)).toBe('a menos de 100 m');
    expect(formatDistance(0.099)).toBe('a menos de 100 m');
  });

  it('rounds to 50 m under a kilometer', () => {
    expect(formatDistance(0.1)).toBe('a 100 m');
    expect(formatDistance(0.43)).toBe('a 450 m');
  });

  it('uses one decimal with a comma under 10 km', () => {
    expect(formatDistance(1.24)).toBe('a 1,2 km');
    expect(formatDistance(9.94)).toBe('a 9,9 km');
  });

  it('rounds to whole kilometers from 10 km', () => {
    expect(formatDistance(12.4)).toBe('a 12 km');
  });

  it('never prints a distance of 1000 m', () => {
    expect(formatDistance(0.99)).toBe('a 1 km');
    expect(formatDistance(0.97)).toBe('a 950 m');
  });
});

describe('distanceLabel', () => {
  it('is null without a position or without the shop point', () => {
    expect(distanceLabel(null, { location: OBELISCO })).toBeNull();
    expect(distanceLabel(OBELISCO, { location: null })).toBeNull();
  });

  it('gives the text when both are known', () => {
    expect(distanceLabel(OBELISCO, { location: PLAZA_ITALIA })).toBe('a 4,4 km');
  });
});

describe('sortByDistance', () => {
  const near = { name: 'cerca', location: PLAZA_ITALIA };
  const far = { name: 'lejos', location: LA_PLATA };
  const unknownA = { name: 'sin punto A', location: null };
  const unknownB = { name: 'sin punto B', location: null };

  it('puts the closest first and keeps shops without a point last, in their order', () => {
    const sorted = sortByDistance([unknownA, far, unknownB, near], OBELISCO);
    expect(sorted.map((s) => s.name)).toEqual(['cerca', 'lejos', 'sin punto A', 'sin punto B']);
  });

  it('puts the farthest first when descending, still leaving unknown ones last', () => {
    const sorted = sortByDistance([unknownA, near, far], OBELISCO, 'desc');
    expect(sorted.map((s) => s.name)).toEqual(['lejos', 'cerca', 'sin punto A']);
  });

  it('does not change the original list', () => {
    const list = [far, near];
    sortByDistance(list, OBELISCO);
    expect(list).toEqual([far, near]);
  });
});
