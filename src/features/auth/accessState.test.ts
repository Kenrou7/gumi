import {
  canCreateBusiness,
  canEnterArea,
  destinationFor,
  homeChangeTarget,
  homePathFor,
  isPublicRoute,
  parseArea,
  personalScreenToRestore,
  resolveArea,
  type AccessState,
} from './accessState';

describe('isPublicRoute', () => {
  it('lets anyone stay on business links and Explorar', () => {
    expect(isPublicRoute(['(app)', '[slug]'])).toBe(true);
    expect(isPublicRoute(['(app)', 'explorar'])).toBe(true);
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
  const ready = (area: 'alumno' | 'profe'): AccessState => ({
    status: 'ready',
    role: 'profe',
    area,
  });

  it('stays on Perfil when switching side', () => {
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'perfil'], '/alumno')).toBeNull();
    expect(homeChangeTarget(ready('profe'), ['(app)', 'perfil'], '/profe')).toBeNull();
  });

  it('stays on Ajustes when switching side, on either side', () => {
    expect(homeChangeTarget(ready('profe'), ['(app)', 'ajustes'], '/profe')).toBeNull();
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'ajustes'], '/alumno')).toBeNull();
  });

  it('lets the old role-folder addresses redirect on their own', () => {
    expect(homeChangeTarget(ready('profe'), ['(app)', 'profe', 'perfil'], '/profe')).toBeNull();
  });

  it('goes home from any other screen', () => {
    expect(homeChangeTarget(ready('alumno'), ['(app)', 'profe', 'alumnos'], '/alumno')).toBe(
      '/alumno',
    );
  });

  it('signing out from Perfil still goes to the landing', () => {
    expect(homeChangeTarget({ status: 'signedOut' }, ['(app)', 'perfil'], '/')).toBe('/');
  });
});

const student: AccessState = { status: 'ready', role: 'alumno', area: 'alumno' };
const teacher: AccessState = { status: 'ready', role: 'profe', area: 'profe' };
// A teacher who chose to study: still a teacher, but living in the student side.
const teacherAsStudent: AccessState = { status: 'ready', role: 'profe', area: 'alumno' };

describe('homePathFor', () => {
  it.each([
    [{ status: 'loading' }, null],
    [{ status: 'signedOut' }, '/'],
    [{ status: 'needsOnboarding' }, '/bienvenida'],
    [{ status: 'deactivated' }, '/reactivar'],
    [student, '/alumno'],
    [teacher, '/profe'],
    [teacherAsStudent, '/alumno'],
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
      destinationFor({ status: 'needsOnboarding' }, '/bienvenida', {
        slug: 'estudio-gumi',
        sessionId: 's-1',
      }),
    ).toBe('/bienvenida');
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
    expect(canEnterArea(teacherAsStudent, 'profe')).toBe(true);
  });
});

describe('resolveArea', () => {
  it('opens a teacher on the side they used last', () => {
    expect(resolveArea('profe', 'alumno')).toBe('alumno');
    expect(resolveArea('profe', 'profe')).toBe('profe');
  });
  it('defaults a teacher to their business', () => {
    expect(resolveArea('profe', null)).toBe('profe');
  });
  it('never sends a plain student to the teacher area, whatever is stored', () => {
    expect(resolveArea('alumno', 'profe')).toBe('alumno');
    expect(resolveArea('alumno', null)).toBe('alumno');
  });
});

describe('parseArea', () => {
  it('accepts the two areas and ignores anything else', () => {
    expect(parseArea('alumno')).toBe('alumno');
    expect(parseArea('profe')).toBe('profe');
    expect(parseArea('admin')).toBeNull();
    expect(parseArea(null)).toBeNull();
  });
});
