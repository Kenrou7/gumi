import { hasMap, mapImageUrl, mapLabel } from './mapLogic';

describe('hasMap', () => {
  it('needs both coordinates', () => {
    expect(hasMap({ latitude: -31.4, longitude: -64.1 })).toBe(true);
    expect(hasMap({ latitude: null, longitude: null })).toBe(false);
    expect(hasMap({ latitude: -31.4, longitude: null })).toBe(false);
  });

  it('accepts 0 as a valid coordinate', () => {
    expect(hasMap({ latitude: 0, longitude: 0 })).toBe(true);
  });
});

describe('mapImageUrl', () => {
  it('points at the function with the slug only, never coordinates or a key', () => {
    expect(mapImageUrl('https://x.supabase.co/', 'estudio-gumi', 'light')).toBe(
      'https://x.supabase.co/functions/v1/business-map?slug=estudio-gumi',
    );
  });

  it('asks for the dark style in dark mode', () => {
    expect(mapImageUrl('https://x.supabase.co', 'estudio-gumi', 'dark')).toBe(
      'https://x.supabase.co/functions/v1/business-map?slug=estudio-gumi&theme=dark',
    );
  });
});

describe('mapLabel', () => {
  it('names the shop and address and says what tapping does', () => {
    expect(mapLabel({ name: 'Estudio Gumi', address: 'Montesquieu 746' })).toBe(
      'Mapa: Estudio Gumi, Montesquieu 746. Tocá para ver cómo llegar',
    );
  });

  it('falls back to the name without an address', () => {
    expect(mapLabel({ name: 'Estudio Gumi', address: ' ' })).toBe(
      'Mapa: Estudio Gumi. Tocá para ver cómo llegar',
    );
  });
});
