import {
  creditsLabel,
  deltaText,
  entryLabel,
  expiryLabel,
  filterMyBusinesses,
  leaveWarning,
  showBuyLink,
  type CreditEntry,
  type MyBusiness,
} from './myBusinessesLogic';

const business: MyBusiness = {
  businessId: 'b1',
  slug: 'sol',
  name: 'Estudio Sol',
  credits: 0,
  upcomingBookings: 0,
  hasPrices: false,
  logoPath: null,
  address: null,
  location: null,
  nextExpiry: null,
  tags: [],
};

const entry: CreditEntry = {
  entryId: 'e1',
  createdAt: '2026-12-14T21:00:00Z',
  delta: -1,
  reason: 'booking',
  note: null,
  sessionTitle: 'Yoga',
};

describe('myBusinessesLogic', () => {
  it('labels a movement with its class when it has one', () => {
    expect(entryLabel(entry)).toBe('Reserva · Yoga');
    expect(entryLabel({ ...entry, reason: 'pack_load', sessionTitle: null })).toBe(
      'Carga de créditos',
    );
  });

  it('spells the sign of a movement', () => {
    expect(deltaText(4)).toBe('+4');
    expect(deltaText(-1)).toBe('−1');
  });

  it('pluralizes credits', () => {
    expect(creditsLabel(0)).toBe('Sin créditos');
    expect(creditsLabel(1)).toBe('1 crédito');
    expect(creditsLabel(3)).toBe('3 créditos');
  });

  it('says when the credits expire, in Buenos Aires days', () => {
    expect(expiryLabel('2027-01-12T12:00:00Z', 3)).toBe('Vencen el 12/1');
    expect(expiryLabel('2027-01-12T12:00:00Z', 1)).toBe('Vence el 12/1');
    // 01:00 UTC is still the previous evening in Buenos Aires.
    expect(expiryLabel('2027-01-13T01:00:00Z', 2)).toBe('Vencen el 12/1');
  });

  it('says nothing about expiry without credits or a date', () => {
    expect(expiryLabel(null, 3)).toBeNull();
    expect(expiryLabel('2027-01-12T12:00:00Z', 0)).toBeNull();
  });

  it('shows the buy link only with one credit or none, and only if there are prices', () => {
    const priced = { ...business, hasPrices: true };
    expect(showBuyLink({ ...priced, credits: 0 })).toBe(true);
    expect(showBuyLink({ ...priced, credits: 1 })).toBe(true);
    expect(showBuyLink({ ...priced, credits: 2 })).toBe(false);
    expect(showBuyLink({ ...priced, hasPrices: false })).toBe(false);
  });

  it('warns only about history when there is nothing at stake', () => {
    expect(leaveWarning(business)).toBe('Se borra tu historial en este comercio.');
  });

  it('warns about future bookings and credits', () => {
    const text = leaveWarning({ ...business, credits: 2, upcomingBookings: 3 });
    expect(text).toContain('Se cancelan tus 3 reservas futuras.');
    expect(text).toContain('Perdés 2 créditos');
    expect(leaveWarning({ ...business, upcomingBookings: 1 })).toContain(
      'Se cancela tu reserva futura.',
    );
  });
});

describe('filterMyBusinesses', () => {
  const shops: MyBusiness[] = [
    { ...business, businessId: 'a', name: 'Estudio Sol' },
    { ...business, businessId: 'b', name: 'Yóga Luna' },
  ];

  it('keeps everything on an empty search', () => {
    expect(filterMyBusinesses(shops, '  ')).toHaveLength(2);
  });

  it('matches by name ignoring case and accents', () => {
    expect(filterMyBusinesses(shops, 'YOGA').map((b) => b.businessId)).toEqual(['b']);
  });

  it('returns nothing when no name matches', () => {
    expect(filterMyBusinesses(shops, 'pilates')).toEqual([]);
  });
});
