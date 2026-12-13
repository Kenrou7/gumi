import { AvatarError, avatarErrorMessage, classifyStorageMessage } from './avatarErrors';

describe('classifyStorageMessage', () => {
  it.each([
    ['The object exceeded the maximum allowed size', 'too_big'],
    ['mime type image/heic is not supported', 'format'],
    ['Failed to fetch', 'network'],
    ['new row violates row-level security policy', 'denied'],
    ['Bucket not found', 'unavailable'],
    ['algo raro', 'unknown'],
  ])('%s -> %s', (message, expected) => {
    expect(classifyStorageMessage(new Error(message))).toBe(expected);
  });
});

describe('avatarErrorMessage', () => {
  it('uses the reason carried by an AvatarError', () => {
    expect(avatarErrorMessage(new AvatarError('unreadable', 'x'))).toContain('No pudimos leer');
  });

  it('adds the technical detail so a report says why it failed', () => {
    const message = avatarErrorMessage(new AvatarError('unreadable', 'Failed to load the image'));
    expect(message).toContain('(Detalle: Failed to load the image)');
  });

  it('classifies plain errors from storage', () => {
    expect(avatarErrorMessage(new Error('exceeded the maximum allowed size'))).toContain('pesada');
  });
});
