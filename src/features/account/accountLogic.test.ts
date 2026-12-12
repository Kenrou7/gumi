import {
  canChangeEmail,
  emailChangeErrorMessage,
  passwordChangeErrorMessage,
  signInMethodLabel,
  validateNewEmail,
} from './accountLogic';

describe('signInMethodLabel', () => {
  it('names Google and falls back to the email code', () => {
    expect(signInMethodLabel('google')).toBe('Ingresás con Google');
    expect(signInMethodLabel('email')).toBe('Ingresás con un código por mail');
    expect(signInMethodLabel(undefined)).toBe('Ingresás con un código por mail');
  });
});

describe('canChangeEmail', () => {
  it('blocks Google accounts only', () => {
    expect(canChangeEmail('google')).toBe(false);
    expect(canChangeEmail('email')).toBe(true);
    expect(canChangeEmail(undefined)).toBe(true);
  });
});

describe('validateNewEmail', () => {
  it('rejects malformed mails and the current one (any case, with spaces)', () => {
    expect(validateNewEmail('ana@', 'a@b.com')).toMatch(/Revisá/);
    expect(validateNewEmail(' A@B.com ', 'a@b.com')).toBe('Ese ya es tu mail.');
  });

  it('accepts a different valid mail', () => {
    expect(validateNewEmail('nuevo@b.com', 'a@b.com')).toBeUndefined();
  });
});

describe('emailChangeErrorMessage', () => {
  it('does not reveal that a mail belongs to another account', () => {
    const text = emailChangeErrorMessage(
      new Error('A user with this email address has already been registered'),
    );
    expect(text).toBe('No pudimos usar ese mail. Probá con otro.');
    expect(text).not.toMatch(/registr|cuenta/i);
  });

  it('maps bad codes, rate limits and the rest', () => {
    expect(emailChangeErrorMessage(new Error('Token has expired or is invalid'))).toMatch(/código/);
    expect(emailChangeErrorMessage(new Error('rate limit'))).toMatch(/Esperá/);
    expect(emailChangeErrorMessage('x')).toMatch(/No pudimos cambiar/);
  });
});

describe('passwordChangeErrorMessage', () => {
  it('explains weak or leaked passwords without quoting server rules', () => {
    const text = passwordChangeErrorMessage(new Error('Password is known to be weak'));
    expect(text).toMatch(/no es lo bastante segura/);
  });

  it('maps a bad code, a rate limit and anything else', () => {
    expect(passwordChangeErrorMessage(new Error('Nonce has expired or is invalid'))).toMatch(
      /código/,
    );
    expect(passwordChangeErrorMessage(new Error('too many requests'))).toMatch(/Esperá/);
    expect(passwordChangeErrorMessage(new Error('boom'))).toBe(
      'No pudimos guardar tu contraseña. Probá de nuevo.',
    );
  });
});
