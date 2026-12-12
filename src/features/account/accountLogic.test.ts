import { signInMethodLabel } from './accountLogic';

describe('signInMethodLabel', () => {
  it('names Google and falls back to the email code', () => {
    expect(signInMethodLabel('google')).toBe('Ingresás con Google');
    expect(signInMethodLabel('email')).toBe('Ingresás con un código por mail');
    expect(signInMethodLabel(undefined)).toBe('Ingresás con un código por mail');
  });
});
