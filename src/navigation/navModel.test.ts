import {
  ALL_NAV_ITEMS,
  BUSINESS_GROUP,
  businessGroupLabel,
  isBusinessRoute,
  navFor,
  pendingBadgeText,
  pendingByRoute,
  pendingLabel,
  totalPending,
  selectedRouteFor,
} from './navModel';

const routesOf = (items: { route: string }[]) => items.map((item) => item.route);

describe('navFor', () => {
  it('gives a student the Agenda and Comercios, without the business group', () => {
    const nav = navFor('alumno');
    expect(routesOf(nav.main)).toEqual(['alumno/index', 'explorar']);
    expect(nav.business).toBeNull();
  });

  it('keeps Comercios for a teacher, plus the business group', () => {
    const nav = navFor('profe');
    expect(routesOf(nav.main)).toEqual(['comercio/index', 'explorar']);
    expect(routesOf(nav.business ?? [])).toEqual([
      'comercio/solicitudes',
      'comercio/clientes',
      'comercio/datos',
    ]);
  });

  it('fits the phone bar: at most five items counting the group and Perfil', () => {
    for (const role of ['alumno', 'profe'] as const) {
      const nav = navFor(role);
      expect(nav.main.length + (nav.business ? 1 : 0) + 1).toBeLessThanOrEqual(5);
    }
  });
});

describe('selectedRouteFor', () => {
  it('marks Explorar on a business page', () => {
    expect(selectedRouteFor('[slug]', 'bottom')).toBe('explorar');
    expect(selectedRouteFor('[slug]', 'left')).toBe('explorar');
  });

  it('marks Perfil on Ajustes on phones, and Ajustes itself on the side rail', () => {
    expect(selectedRouteFor('ajustes', 'bottom')).toBe('perfil');
    expect(selectedRouteFor('ajustes', 'left')).toBe('ajustes');
  });

  it('marks the route itself everywhere else', () => {
    expect(selectedRouteFor('alumno/index', 'bottom')).toBe('alumno/index');
  });
});

describe('isBusinessRoute', () => {
  it('recognizes the routes inside Mi comercio only', () => {
    expect(isBusinessRoute('comercio/solicitudes')).toBe(true);
    expect(isBusinessRoute('comercio/datos')).toBe(true);
    expect(isBusinessRoute('comercio/index')).toBe(false);
    expect(isBusinessRoute('perfil')).toBe(false);
  });
});

describe('pending bubble', () => {
  it('hides at zero and caps long numbers', () => {
    expect(pendingBadgeText(0)).toBeNull();
    expect(pendingBadgeText(3)).toBe('3');
    expect(pendingBadgeText(120)).toBe('99+');
  });

  it('says the count in the accessible name, not only with color', () => {
    expect(businessGroupLabel(0)).toBe(BUSINESS_GROUP.title);
    expect(businessGroupLabel(1)).toBe('Mi comercio, 1 pendiente');
    expect(businessGroupLabel(4)).toBe('Mi comercio, 4 pendientes');
  });

  it('counts per item and the group bubble is the sum', () => {
    const byRoute = pendingByRoute(2);
    expect(byRoute['comercio/solicitudes']).toBe(2);
    expect(totalPending(byRoute)).toBe(2);
    expect(totalPending({ ...byRoute, 'comercio/clientes': 3 })).toBe(5);
    expect(totalPending(pendingByRoute(0))).toBe(0);
    expect(pendingByRoute(1, 2)['comercio/datos']).toBe(2);
    expect(totalPending(pendingByRoute(1, 2))).toBe(3);
  });

  it('names an item with its count, nothing extra at zero', () => {
    expect(pendingLabel('Solicitudes', 0)).toBe('Solicitudes');
    expect(pendingLabel('Solicitudes', 1)).toBe('Solicitudes, 1 pendiente');
    expect(pendingLabel('Solicitudes', 2)).toBe('Solicitudes, 2 pendientes');
  });

  it('keeps the short phone title inside the accessible name (speech users say what they see)', () => {
    const short = BUSINESS_GROUP.shortTitle.toLowerCase();
    expect(businessGroupLabel(0).toLowerCase()).toContain(short);
    expect(businessGroupLabel(2).toLowerCase()).toContain(short);
  });
});

describe('ALL_NAV_ITEMS', () => {
  it('declares every route once', () => {
    const routes = routesOf(ALL_NAV_ITEMS);
    expect(new Set(routes).size).toBe(routes.length);
  });
});
