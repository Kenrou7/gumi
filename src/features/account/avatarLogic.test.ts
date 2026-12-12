import { avatarUrl, centerSquare, initialsOf, newAvatarPath } from './avatarLogic';

describe('centerSquare', () => {
  it('crops the sides of a landscape photo', () => {
    expect(centerSquare(400, 300)).toEqual({ originX: 50, originY: 0, width: 300, height: 300 });
  });

  it('crops top and bottom of a portrait photo', () => {
    expect(centerSquare(300, 401)).toEqual({ originX: 0, originY: 50, width: 300, height: 300 });
  });

  it('keeps a square photo whole', () => {
    expect(centerSquare(200, 200)).toEqual({ originX: 0, originY: 0, width: 200, height: 200 });
  });
});

describe('initialsOf', () => {
  it('uses first and last word', () => {
    expect(initialsOf('  ana  maría pérez ')).toBe('AP');
  });

  it('uses one letter for a single name', () => {
    expect(initialsOf('dani')).toBe('D');
  });

  it('falls back when the name is empty', () => {
    expect(initialsOf('   ')).toBe('?');
  });
});

describe('avatar paths', () => {
  it('lives in the user folder with a unique name per upload', () => {
    const a = newAvatarPath('u1', new Date(1000));
    expect(a).toBe('u1/1000.jpg');
    expect(newAvatarPath('u1', new Date(2000))).not.toBe(a);
  });

  it('builds the public url without doubling slashes', () => {
    expect(avatarUrl('http://x.test/', 'u1/1.jpg')).toBe(
      'http://x.test/storage/v1/object/public/avatars/u1/1.jpg',
    );
  });
});
