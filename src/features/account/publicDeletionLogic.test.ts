import { codeSentMessage, hasAccountSession, publicDeletionCopy } from './publicDeletionLogic';

describe('codeSentMessage', () => {
  it('never says whether the mail has an account', () => {
    expect(codeSentMessage(' ana@gumi.test ')).toBe(
      'Si hay una cuenta con ana@gumi.test, le mandamos un código de 6 dígitos. Escribilo acá.',
    );
  });
});

describe('hasAccountSession', () => {
  it('goes to confirming for any signed-in state', () => {
    expect(hasAccountSession({ status: 'ready', role: 'alumno' })).toBe(true);
    expect(hasAccountSession({ status: 'deactivated' })).toBe(true);
    expect(
      hasAccountSession({ status: 'needsOnboarding', hasProfile: false, pledgeRequired: false }),
    ).toBe(true);
  });

  it('asks for the mail and the code otherwise', () => {
    expect(hasAccountSession({ status: 'signedOut' })).toBe(false);
    expect(hasAccountSession({ status: 'loading' })).toBe(false);
  });
});

describe('publicDeletionCopy', () => {
  it('names each button and says the withdrawal deletes the account', () => {
    expect(publicDeletionCopy('baja').title).toBe('Botón de baja');
    const withdrawal = publicDeletionCopy('arrepentimiento');
    expect(withdrawal.title).toBe('Botón de arrepentimiento');
    expect(withdrawal.intro).toMatch(/elimina tu cuenta/);
  });
});
