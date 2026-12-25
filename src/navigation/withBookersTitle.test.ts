import { navFor, withBookersTitle } from './navModel';

describe('withBookersTitle', () => {
  it("names the bookers' item in the business's word and leaves the rest", () => {
    const layout = withBookersTitle(navFor('profe'), 'Pacientes');
    expect(layout.business?.map((item) => item.title)).toEqual([
      'Solicitudes',
      'Pacientes',
      'Datos del comercio',
    ]);
  });

  it('does not touch a bar without the business group', () => {
    const layout = navFor('alumno');
    expect(withBookersTitle(layout, 'Pacientes')).toBe(layout);
  });
});
