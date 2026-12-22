import { draftToValues, initialDraft, isDraftDirty } from './packDraft';
import type { PriceOption } from './pricingApi';

const pack: PriceOption = {
  id: 'p4',
  kind: 'pack',
  quantity: 4,
  priceArs: 110000,
  validityDays: 30,
  active: true,
  name: 'Promo',
  conditions: null,
  isSpecial: false,
  peoplePerClass: 2,
};

describe('initialDraft', () => {
  it('starts empty for a new pack, valid for 30 days', () => {
    expect(initialDraft(null)).toMatchObject({ name: '', quantity: '', validityDays: '30' });
  });
  it('copies the pack being edited', () => {
    expect(initialDraft(pack)).toEqual({
      name: 'Promo',
      conditions: '',
      quantity: '4',
      price: '110000',
      validityDays: '30',
      peoplePerClass: '2',
    });
  });
});

describe('draftToValues', () => {
  it('names an unnamed pack "Pack de n" and trims the conditions', () => {
    const draft = { ...initialDraft(null), quantity: '8', price: '200.000', conditions: '  ' };
    expect(draftToValues(draft)).toEqual({
      name: 'Pack de 8',
      conditions: null,
      quantity: 8,
      priceArs: 200000,
      validityDays: 30,
      peoplePerClass: 1,
    });
  });
});

describe('isDraftDirty', () => {
  it('is false until something changes', () => {
    expect(isDraftDirty(initialDraft(pack), pack)).toBe(false);
    expect(isDraftDirty({ ...initialDraft(pack), name: 'Otro' }, pack)).toBe(true);
  });
});
