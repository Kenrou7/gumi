import { publicNavFor } from './publicNav';

describe('publicNavFor', () => {
  it('offers sign-in and Explorar to someone signed out on a business page', () => {
    expect(publicNavFor({ status: 'signedOut' }, 'business')).toEqual({
      home: '/',
      explore: { label: 'Explorar', href: '/explorar' },
      primary: { label: 'Ingresar', href: '/ingresar' },
    });
  });

  it('does not link Explorar to itself', () => {
    expect(publicNavFor({ status: 'signedOut' }, 'explore').explore).toBeNull();
  });

  it('takes a student back to their classes and explores inside their tabs', () => {
    const nav = publicNavFor({ status: 'ready', role: 'alumno' }, 'business');
    expect(nav.home).toBe('/alumno');
    expect(nav.primary).toEqual({ label: 'Mis clases', href: '/alumno' });
    expect(nav.explore?.href).toBe('/alumno/explorar');
  });

  it('takes a teacher back to their panel', () => {
    const nav = publicNavFor({ status: 'ready', role: 'profe' }, 'explore');
    expect(nav.home).toBe('/profe');
    expect(nav.primary).toEqual({ label: 'Mi panel', href: '/profe' });
  });

  it('sends someone without a profile to finish it', () => {
    expect(publicNavFor({ status: 'needsOnboarding' }, 'business').primary).toEqual({
      label: 'Completar perfil',
      href: '/bienvenida',
    });
  });

  it('shows no main action while the session is still loading', () => {
    expect(publicNavFor({ status: 'loading' }, 'business').primary).toBeNull();
  });
});
