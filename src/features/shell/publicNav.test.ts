import { publicNavFor } from './publicNav';

describe('publicNavFor', () => {
  it('offers only the brand and sign-in to someone signed out', () => {
    expect(publicNavFor({ status: 'signedOut' })).toEqual({
      home: '/',
      primary: { label: 'Ingresar', href: '/ingresar' },
    });
  });

  it('sends someone without a profile to finish it', () => {
    expect(publicNavFor({ status: 'needsOnboarding' })?.primary).toEqual({
      label: 'Completar perfil',
      href: '/bienvenida',
    });
  });

  it('shows no main action while the session is still loading', () => {
    expect(publicNavFor({ status: 'loading' })?.primary).toBeNull();
  });

  it.each(['alumno', 'profe'] as const)(
    'hides the bar once signed in as %s (tabs take over)',
    (role) => {
      expect(publicNavFor({ status: 'ready', role, area: role })).toBeNull();
    },
  );
});
