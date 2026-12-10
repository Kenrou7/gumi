import { bookActionFor } from './bookAction';

describe('bookActionFor', () => {
  it('asks for login when signed out', () => {
    expect(bookActionFor({ status: 'signedOut' })).toBe('login');
  });
  it('sends people without a profile to onboarding first', () => {
    expect(bookActionFor({ status: 'needsOnboarding' })).toBe('onboarding');
  });
  it('joins the business when the account is ready, whatever the role', () => {
    expect(bookActionFor({ status: 'ready', role: 'alumno' })).toBe('join');
    expect(bookActionFor({ status: 'ready', role: 'profe' })).toBe('join');
  });
  it('waits while the session is still being restored', () => {
    expect(bookActionFor({ status: 'loading' })).toBe('wait');
  });
});
