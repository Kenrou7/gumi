import {
  googlePhotoFromIdentities,
  googlePhotoUrl,
  isAcceptableJpeg,
  shouldCopyGoogleAvatar,
} from './googleAvatar';

describe('googlePhotoUrl', () => {
  it('accepts a Google photo host and asks for a 256 px square JPEG', () => {
    expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/abc123=s96-c')).toBe(
      'https://lh3.googleusercontent.com/a/abc123=s256-c-rj',
    );
  });

  it('adds the size when the URL has none', () => {
    expect(googlePhotoUrl('https://lh3.googleusercontent.com/a/abc123')).toBe(
      'https://lh3.googleusercontent.com/a/abc123=s256-c-rj',
    );
  });

  it.each([
    'https://evil.com/a.jpg',
    'https://googleusercontent.com.evil.com/a',
    'https://lh3.googleusercontent.com.evil.com/a',
    'https://evil.com/?x=lh3.googleusercontent.com',
    'http://lh3.googleusercontent.com/a',
    'https://lh3.googleusercontent.com:8443/a',
    'https://user:pw@lh3.googleusercontent.com/a',
    'https://127.0.0.1/a',
    'https://localhost/a',
    'not a url',
    '',
    42,
    null,
  ])('rejects %p', (value) => {
    expect(googlePhotoUrl(value)).toBeNull();
  });
});

describe('googlePhotoFromIdentities', () => {
  it('reads the photo from the google identity only', () => {
    const photo = 'https://lh3.googleusercontent.com/a/x=s96-c';
    expect(
      googlePhotoFromIdentities([
        { provider: 'email', identity_data: { avatar_url: 'https://evil.com/a' } },
        { provider: 'google', identity_data: { picture: photo } },
      ]),
    ).toBe('https://lh3.googleusercontent.com/a/x=s256-c-rj');
  });

  it('is null without a google identity or with a foreign host', () => {
    expect(googlePhotoFromIdentities([{ provider: 'email' }])).toBeNull();
    expect(googlePhotoFromIdentities(undefined)).toBeNull();
    expect(
      googlePhotoFromIdentities([
        { provider: 'google', identity_data: { avatar_url: 'https://evil.com/a' } },
      ]),
    ).toBeNull();
  });
});

describe('shouldCopyGoogleAvatar', () => {
  it('copies when there is no own photo', () => {
    expect(shouldCopyGoogleAvatar(false, false)).toBe(true);
  });

  it('never overwrites an own photo on its own', () => {
    expect(shouldCopyGoogleAvatar(true, false)).toBe(false);
  });

  it('overwrites only when asked', () => {
    expect(shouldCopyGoogleAvatar(true, true)).toBe(true);
  });
});

describe('isAcceptableJpeg', () => {
  const jpeg = (size: number) => {
    const bytes = new Uint8Array(size);
    bytes.set([0xff, 0xd8, 0xff]);
    return bytes;
  };

  it('accepts a small JPEG', () => {
    expect(isAcceptableJpeg(jpeg(1000))).toBe(true);
  });

  it('rejects other formats and oversized files', () => {
    expect(isAcceptableJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2]))).toBe(false);
    expect(isAcceptableJpeg(jpeg(600 * 1024))).toBe(false);
    expect(isAcceptableJpeg(new Uint8Array())).toBe(false);
  });
});
