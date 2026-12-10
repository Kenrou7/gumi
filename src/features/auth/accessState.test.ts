import { canCreateBusiness, canEnterArea, homePathFor, type AccessState } from './accessState';

const student: AccessState = { status: 'ready', role: 'alumno' };
const teacher: AccessState = { status: 'ready', role: 'profe' };

describe('homePathFor', () => {
  it.each([
    [{ status: 'loading' }, null],
    [{ status: 'signedOut' }, '/'],
    [{ status: 'needsOnboarding' }, '/bienvenida'],
    [student, '/alumno'],
    [teacher, '/profe'],
  ] as [AccessState, string | null][])('%j -> %s', (state, path) => {
    expect(homePathFor(state)).toBe(path);
  });
});

describe('canCreateBusiness', () => {
  it('is open only to ready students (teachers already have a business)', () => {
    expect(canCreateBusiness(student)).toBe(true);
    expect(canCreateBusiness(teacher)).toBe(false);
    expect(canCreateBusiness({ status: 'needsOnboarding' })).toBe(false);
    expect(canCreateBusiness({ status: 'signedOut' })).toBe(false);
  });
});

describe('canEnterArea', () => {
  it('blocks everything until the account is ready', () => {
    for (const status of ['loading', 'signedOut', 'needsOnboarding'] as const) {
      expect(canEnterArea({ status }, 'alumno')).toBe(false);
      expect(canEnterArea({ status }, 'profe')).toBe(false);
    }
  });

  it('keeps students out of the teacher area', () => {
    expect(canEnterArea(student, 'profe')).toBe(false);
    expect(canEnterArea(student, 'alumno')).toBe(true);
  });

  it('lets teachers into both areas', () => {
    expect(canEnterArea(teacher, 'profe')).toBe(true);
    expect(canEnterArea(teacher, 'alumno')).toBe(true);
  });
});
