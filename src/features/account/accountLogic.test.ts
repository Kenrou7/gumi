import {
  canChangeEmail,
  dataExportFile,
  deactivationWarning,
  deleteAccountErrorMessage,
  deletionReceiptMessage,
  deletionWarning,
  emailChangeErrorMessage,
  formatArgentinePhone,
  googleLinkErrorMessage,
  googleLinkState,
  isBlockedByBusiness,
  isDeleteConfirmed,
  TEACHER_BUSINESS_HREF,
  teacherBlockedMessage,
  passwordChangeErrorMessage,
  signInMethodLabel,
  validateContact,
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

describe('formatArgentinePhone', () => {
  it.each([
    ['11 5555-1234', '+54 9 11 5555-1234'],
    ['+54 9 11 5555 1234', '+54 9 11 5555-1234'],
    ['011 5555-1234', '+54 9 11 5555-1234'],
    ['011 15 5555-1234', '+54 9 11 5555-1234'],
    ['+5493515551234', '+54 9 351 555-1234'],
  ])('normalizes %s', (raw, expected) => {
    expect(formatArgentinePhone(raw)).toBe(expected);
  });

  it('rejects numbers that are too short or too long', () => {
    expect(formatArgentinePhone('5555-1234')).toBeNull();
    expect(formatArgentinePhone('+54 9 11 5555-12345')).toBeNull();
    expect(formatArgentinePhone('abc')).toBeNull();
  });
});

describe('validateContact', () => {
  it('accepts an empty phone with the teacher option off', () => {
    expect(validateContact({ phone: '', useStaffPhone: false, staffPhone: '' })).toEqual({});
  });

  it('ignores a leftover teacher phone while the option is off', () => {
    expect(validateContact({ phone: '', useStaffPhone: false, staffPhone: 'xx' })).toEqual({});
  });

  it('flags a bad phone and a bad teacher phone separately', () => {
    const errors = validateContact({ phone: '123', useStaffPhone: true, staffPhone: '' });
    expect(errors.phone).toMatch(/Revisá el número/);
    expect(errors.staffPhone).toMatch(/Revisá el número/);
  });

  it('accepts a valid teacher phone', () => {
    expect(validateContact({ phone: '', useStaffPhone: true, staffPhone: '11 5555-1234' })).toEqual(
      {},
    );
  });
});

describe('googleLinkState', () => {
  it('is notLinked without a google identity', () => {
    expect(googleLinkState(['email'])).toBe('notLinked');
    expect(googleLinkState([])).toBe('notLinked');
  });

  it('allows unlinking only while another way in exists', () => {
    expect(googleLinkState(['email', 'google'])).toBe('linked');
    expect(googleLinkState(['google'])).toBe('onlyWayIn');
  });
});

describe('deactivationWarning', () => {
  it('only mentions bookings when there are some', () => {
    expect(deactivationWarning(0)).not.toMatch(/Se cancela/);
    expect(deactivationWarning(1)).toMatch(/Se cancela tu reserva futura/);
    expect(deactivationWarning(3)).toMatch(/Se cancelan tus 3 reservas futuras/);
  });

  it('always says the account hides and how to come back', () => {
    expect(deactivationWarning(0)).toMatch(/oculta/);
    expect(deactivationWarning(0)).toMatch(/reactivala/);
  });
});

describe('isDeleteConfirmed', () => {
  it('accepts ELIMINAR ignoring case and stray spaces, nothing else', () => {
    expect(isDeleteConfirmed('ELIMINAR')).toBe(true);
    expect(isDeleteConfirmed('  eliminar ')).toBe(true);
    expect(isDeleteConfirmed('')).toBe(false);
    expect(isDeleteConfirmed('ELIMINA')).toBe(false);
    expect(isDeleteConfirmed('ELIMINAR TODO')).toBe(false);
  });
});

describe('deletionWarning', () => {
  it('always says what is erased, what stays and that unused credits are lost', () => {
    const text = deletionWarning(0);
    expect(text).toMatch(/nombre, mail, teléfono y foto/);
    expect(text).toMatch(/Alumno eliminado/);
    expect(text).toMatch(/créditos que no usaste se pierden/);
    expect(text).not.toMatch(/Se cancela/);
  });

  it('mentions the future bookings when there are some', () => {
    expect(deletionWarning(1)).toMatch(/Se cancela tu reserva futura/);
    expect(deletionWarning(3)).toMatch(/Se cancelan tus 3 reservas futuras/);
  });
});

describe('deleteAccountErrorMessage', () => {
  it('explains the teacher block and falls back to a generic text', () => {
    expect(deleteAccountErrorMessage(new Error('teacher_has_business'))).toMatch(
      /pausar tu comercio/,
    );
    expect(deleteAccountErrorMessage(new Error('boom'))).toMatch(/No pudimos eliminar/);
    expect(deleteAccountErrorMessage('x')).toMatch(/No pudimos eliminar/);
  });
});

describe('deletionReceiptMessage', () => {
  it('shows the ticket and says it went by mail', () => {
    expect(deletionReceiptMessage({ ticket: 'B-000042', emailSent: true })).toBe(
      'Eliminamos tu cuenta. Número de trámite: B-000042. Te lo mandamos por mail.',
    );
  });

  it('asks to write the ticket down when the mail failed', () => {
    expect(deletionReceiptMessage({ ticket: 'B-000042', emailSent: false })).toMatch(
      /B-000042.*No pudimos mandarte el mail/,
    );
  });

  it('still confirms the deletion without a ticket', () => {
    expect(deletionReceiptMessage({ ticket: null, emailSent: false })).toBe(
      'Eliminamos tu cuenta.',
    );
  });
});

describe('dataExportFile', () => {
  it('names the file by date and pretty-prints the JSON', () => {
    const data = { profile: { full_name: 'Ana' } };
    const file = dataExportFile(data, new Date('2027-01-02T15:00:00Z'));
    expect(file.name).toBe('mis-datos-gumi-2027-01-02.json');
    expect(JSON.parse(file.content)).toEqual(data);
    expect(file.content).toContain('\n');
  });
});

describe('googleLinkErrorMessage', () => {
  it('explains the only-way-in case and falls back to a generic text', () => {
    expect(googleLinkErrorMessage(new Error('User must have at least 2 identities'))).toMatch(
      /única forma/,
    );
    expect(googleLinkErrorMessage(new Error('boom'))).toMatch(/Probá de nuevo/);
  });
});

describe('teacher block', () => {
  it('sends the teacher to Datos del comercio, not to the app settings', () => {
    expect(TEACHER_BUSINESS_HREF).toBe('/comercio/datos');
    expect(teacherBlockedMessage('desactivar')).toBe(
      'Para desactivar tu cuenta primero tenés que pausar tu comercio.',
    );
  });

  it('blocks only teachers whose business is active (or still loading)', () => {
    expect(isBlockedByBusiness(false, null)).toBe(false);
    expect(isBlockedByBusiness(true, null)).toBe(true);
    expect(isBlockedByBusiness(true, { pausedAt: null })).toBe(true);
    expect(isBlockedByBusiness(true, { pausedAt: '2027-01-01T00:00:00Z' })).toBe(false);
  });
});
