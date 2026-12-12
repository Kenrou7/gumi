import type { AccessState } from '@/features/auth/accessState';

import { ALL_TABS, TABS_BY_AREA, selectedTabFor, tabAreaFor } from './tabSets';

const student: AccessState = { status: 'ready', role: 'alumno', area: 'alumno' };
const teacher: AccessState = { status: 'ready', role: 'profe', area: 'profe' };
const teacherAsStudent: AccessState = { status: 'ready', role: 'profe', area: 'alumno' };

describe('tabAreaFor', () => {
  it.each([
    [student, 'explorar', 'alumno'],
    [student, '[slug]', 'alumno'],
    [teacher, 'explorar', 'profe'],
    [teacher, '[slug]', 'profe'],
    // Opening another business's link while on the student side keeps the student tabs.
    [teacherAsStudent, '[slug]', 'alumno'],
    [teacherAsStudent, 'explorar', 'alumno'],
  ] as const)('frames public pages with the tabs of the area in use', (access, route, area) => {
    expect(tabAreaFor(access, route)).toBe(area);
  });

  it('keeps the tabs of the folder the route lives in', () => {
    expect(tabAreaFor(teacher, 'alumno/turnos')).toBe('alumno');
    expect(tabAreaFor(student, 'profe/index')).toBe('profe');
  });

  it.each([{ status: 'signedOut' }, { status: 'needsOnboarding' }, { status: 'loading' }] as const)(
    'shows no tabs without a ready session ($status)',
    (access) => {
      expect(tabAreaFor(access, 'explorar')).toBeNull();
    },
  );
});

describe('selectedTabFor', () => {
  it('marks Explorar on a business page', () => {
    expect(selectedTabFor('[slug]')).toBe('explorar');
  });

  it('marks Perfil on Ajustes, which has no tab of its own', () => {
    expect(selectedTabFor('ajustes')).toBe('perfil');
  });

  it('marks the route itself everywhere else', () => {
    expect(selectedTabFor('alumno/turnos')).toBe('alumno/turnos');
  });
});

describe('tab sets', () => {
  it('both roles can reach Explorar from their tabs', () => {
    expect(TABS_BY_AREA.alumno.map((tab) => tab.name)).toContain('explorar');
    expect(TABS_BY_AREA.profe.map((tab) => tab.name)).toContain('explorar');
  });

  it('declares every route once', () => {
    const names = ALL_TABS.map((tab) => tab.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
