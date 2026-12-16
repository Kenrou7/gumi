import { logoUrl, newLogoPath } from './logoLogic';

describe('logo paths', () => {
  it('puts each upload in the shop folder with a fresh name', () => {
    const path = newLogoPath('b-1', new Date(1_700_000_000_000));
    expect(path).toBe('b-1/1700000000000.jpg');
    expect(newLogoPath('b-1', new Date(1_700_000_000_001))).not.toBe(path);
  });

  it('builds the public url of the logo bucket', () => {
    expect(logoUrl('https://x.supabase.co/', 'b-1/1.jpg')).toBe(
      'https://x.supabase.co/storage/v1/object/public/business-logos/b-1/1.jpg',
    );
  });
});
