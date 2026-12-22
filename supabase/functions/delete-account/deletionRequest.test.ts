import { deletionMail, formatArgentinaDateTime, MAIL_FROM, parseSource } from './deletionRequest';

describe('parseSource', () => {
  it('keeps the public buttons', () => {
    expect(parseSource('baja')).toBe('baja');
    expect(parseSource('arrepentimiento')).toBe('arrepentimiento');
  });

  it('treats anything else as Perfil (the old request sends no source)', () => {
    expect(parseSource(undefined)).toBe('perfil');
    expect(parseSource('otro')).toBe('perfil');
    expect(parseSource(3)).toBe('perfil');
  });
});

describe('formatArgentinaDateTime', () => {
  it('uses Buenos Aires time (UTC-3)', () => {
    expect(formatArgentinaDateTime(new Date('2026-12-21T21:05:00Z'))).toMatch(
      /21\/12\/2026.*18:05/,
    );
  });
});

describe('deletionMail', () => {
  const at = new Date('2026-12-21T21:05:00Z');

  it('goes to the account mail with the ticket in the subject and the body', () => {
    const mail = deletionMail('ana@example.com', 'B-000042', 'baja', at);
    expect(mail.from).toBe(MAIL_FROM);
    expect(mail.to).toBe('ana@example.com');
    expect(mail.subject).toContain('B-000042');
    expect(mail.text).toContain('Número de trámite: B-000042');
    expect(mail.text).toContain('pedido de baja');
    expect(mail.text).toMatch(/18:05/);
  });

  it('names the withdrawal when it came from the arrepentimiento button', () => {
    expect(deletionMail('a@b.co', 'B-000001', 'arrepentimiento', at).text).toContain(
      'pedido de arrepentimiento',
    );
  });

  it('says what is deleted and what stays, as the privacy policy does', () => {
    const { text } = deletionMail('a@b.co', 'B-000001', 'perfil', at);
    expect(text).toContain('nombre, mail, teléfono y foto');
    expect(text).toContain('Alumno eliminado');
  });
});
