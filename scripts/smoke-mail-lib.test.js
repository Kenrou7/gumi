const { aliasOf, sixDigitCode, hasLink, textPartOf } = require('./smoke-mail-lib.cjs');

describe('smoke-mail-lib', () => {
  it('builds a plus alias', () => {
    expect(aliasOf('prueba@gmail.com', 'dev1-42')).toBe('prueba+dev1-42@gmail.com');
  });

  it.each(['no-es-un-mail', 'a+b@gmail.com', ''])('rejects %p as an inbox', (inbox) => {
    expect(() => aliasOf(inbox, 'x')).toThrow('TEST_INBOX_USER');
  });

  it('finds the single six-digit code', () => {
    expect(sixDigitCode('Tu código:\n123456\nIgnorá este mail.')).toBe('123456');
    expect(sixDigitCode('123456 y 123456')).toBe('123456');
  });

  it('refuses to guess when there is no code or several', () => {
    expect(sixDigitCode('sin código')).toBeNull();
    expect(sixDigitCode('123456 y 654321')).toBeNull();
    expect(sixDigitCode('1234567')).toBeNull();
  });

  it('picks text/plain over html, and part 1 for a single-part mail', () => {
    const multipart = {
      type: 'multipart/alternative',
      childNodes: [
        { part: '1', type: 'text/html' },
        { part: '2', type: 'text/plain' },
      ],
    };
    expect(textPartOf(multipart)).toBe('2');
    expect(textPartOf({ type: 'text/html' })).toBe('1');
    expect(textPartOf({ type: 'image/png' })).toBeNull();
  });

  it('detects links', () => {
    expect(hasLink('entrá a https://gumi.ar/x')).toBe(true);
    expect(hasLink('solo un código 123456')).toBe(false);
  });
});
