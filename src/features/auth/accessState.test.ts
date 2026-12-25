import {
  canCreateBusiness,
  canEnterArea,
  destinationFor,
  homeChangeTarget,
  homePathFor,
  isPublicRoute,
  personalScreenToRestore,
  type AccessState,
} from './accessState';

const NEEDS_ONBOARDING: AccessState = {
  status: 'needsOnboarding',
  hasProfile: false,
  pledgeRequired: false,
};

describe('isPublicRoute', () => {
  it('lets anyone stay on business links and Explorar', () => {
    expect(isPublicRoute(['(app)', '[slug]'])).toBe(true);
    expect(isPublicRoute(['(app)', 'explorar'])).toBe(true);
  });

  it('keeps the Botón de baja and de arrepentimiento open, with or without a session', () => {
    expect(isPublicRoute(['baja'])).toBe(true);
    expect(isPublicRoute(['arrepentimiento'])).toBe(true);
  });

  it('guards the rest', () => {
    expect(isPublicRoute(['(app)', 'alumno', 'turnos'])).toBe(false);
    expect(isPublicRoute(['ingresar'])).toBe(false);
    expect(isPublicRoute([])).toBe(false);
  });
});

describe('personalScreenToRestore', () => {
  it('goes back to Perfil when a cold load of the old address landed on the default tab', () => {
    expect(personalScreenToRestore(['profe', 'perfil'], ['(app)', 'alumno'])).toBe('/perfil');
  });

  it('does the same for Ajustes', () => {
    expect(personalScreenToRestore(['ajustes'], ['(app)', 'alumno'])).toBe('/ajustes');
  });

  it('does nothing when the router is already there or the address was another screen', () => {
    expect(personalScreenToRestore(['perfil'], ['(app)', 'perfil'])).toBeNull();
    expect(personalScreenToRestore(['profe', 'alumnos'], ['(app)', 'alumno'])).toBeNull();
    expect(personalScreenToRestore([], [])).toBeNull();
  });
});

describe('homeChangeTarget', () => {
  const ready = (role: 'alumno' | 'profe'): AccessState => ({ status: 'ready', role });

  it('stays on Perfil when the home changes', () => {
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'perfil'], '/alumno')).toBeNull();
    expect(homeChangeTarget(ready('profe'), ['(app)', 'perfil'], '/comercio')).toBeNull();
  });

  it('stays on Ajustes when the home changes, for either role', () => {
    expect(homeChangeTarget(ready('profe'), ['(app)', 'ajustes'], '/comercio')).toBeNull();
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'ajustes'], '/alumno')).toBeNull();
  });

  it('lets the old role-folder addresses redirect on their own', () => {
    expect(homeChangeTarget(ready('profe'), ['(app)', 'profe', 'perfil'], '/comercio')).toBeNull();
  });

  it('goes home from any other screen', () => {
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'comercio', 'clientes'], '/alumno')).toBe(
      '/alumno',
    );
  });

  it('signing out from Perfil still goes to the landing', () => {
    expect(homeChangeTarget({ status: 'signedOut' }, ['(app)', 'perfil'], '/')).toBe('/');
  });
});

const student: AccessState = { status: 'ready', role: 'alumno' };
const teacher: AccessState = { status: 'ready', role: 'profe' };

describe('homePathFor', () => {
  it.each([
    [{ status: 'loading' }, null],
    [{ status: 'signedOut' }, '/'],
    [{ status: 'needsOnboarding' }, '/bienvenida'],
    [{ status: 'deactivated' }, '/reactivar'],
    [student, '/alumno'],
    [teacher, '/comercio'],
  ] as [AccessState, string | null][])('%j -> %s', (state, path) => {
    expect(homePathFor(state)).toBe(path);
  });
});

describe('destinationFor', () => {
  it('returns to the business link someone came from once the account is ready', () => {
    expect(destinationFor(student, '/alumno', { slug: 'estudio-gumi', sessionId: null })).toBe(
      '/estudio-gumi',
    );
  });
  it('carries the class they tried to book so the page can finish the booking', () => {
    expect(destinationFor(student, '/alumno', { slug: 'estudio-gumi', sessionId: 'a b' })).toBe(
      '/estudio-gumi?reservar=a%20b',
    );
  });
  it('goes home when there is no pending link', () => {
    expect(destinationFor(student, '/alumno', null)).toBe('/alumno');
  });
  it('keeps onboarding first: the pending link waits until the profile exists', () => {
    expect(
      destinationFor(NEEDS_ONBOARDING, '/bienvenida', {
        slug: 'estudio-gumi',
        sessionId: 's-1',
      }),
    ).toBe('/bienvenida');
  });
  it('sends whoever said "dar clases" at sign-up to create their business', () => {
    expect(destinationFor(student, '/alumno', 'teach')).toBe('/comercio/nuevo');
  });
  it('ignores the teaching answer when the account already has a business', () => {
    expect(destinationFor(teacher, '/comercio', 'teach')).toBe('/comercio');
  });
});

describe('canCreateBusiness', () => {
  it('is open only to ready students (teachers already have a business)', () => {
    expect(canCreateBusiness(student)).toBe(true);
    expect(canCreateBusiness(teacher)).toBe(false);
    expect(canCreateBusiness(NEEDS_ONBOARDING)).toBe(false);
    expect(canCreateBusiness({ status: 'signedOut' })).toBe(false);
  });
});

describe('canEnterArea', () => {
  it('blocks everything until the account is ready', () => {
    for (const state of [
      { status: 'loading' },
      { status: 'signedOut' },
      NEEDS_ONBOARDING,
    ] as const) {
      expect(canEnterArea(state, 'alumno')).toBe(false);
      expect(canEnterArea(state, 'profe')).toBe(false);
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
