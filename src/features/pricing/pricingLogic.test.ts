import {
  classesLabel,
  defaultPackName,
  formatArs,
  moveItem,
  packName,
  packSummary,
  parseWholeNumber,
  peopleLabel,
  pricePerClass,
  savingsPerClass,
  savingsPercent,
  validatePack,
  validatePrice,
} from './pricingLogic';

const CLASE = { singular: 'clase', plural: 'clases', gender: 'f' } as const;

describe('formatArs', () => {
  it('uses dot thousands separators', () => {
    expect(formatArs(110000)).toBe('$ 110.000');
    expect(formatArs(30000)).toBe('$ 30.000');
    expect(formatArs(950)).toBe('$ 950');
    expect(formatArs(1234567)).toBe('$ 1.234.567');
    expect(formatArs(0)).toBe('$ 0');
  });
});

describe('pricePerClass / savingsPercent', () => {
  it('matches the card example', () => {
    expect(pricePerClass(110000, 4)).toBe(27500);
    expect(savingsPercent(30000, 110000, 4)).toBe(8);
    expect(packSummary(30000, 110000, 4, 1, CLASE)).toBe(
      '$ 27.500 por clase · ahorrás 8 % ($ 2.500 menos por clase)',
    );
    expect(savingsPerClass(30000, 110000, 4)).toBe(2500);
  });
  it('rounds the per-class price to whole pesos', () => {
    expect(pricePerClass(100000, 3)).toBe(33333);
  });
  it('shows no saving when the pack is not cheaper or there is no single price', () => {
    expect(savingsPercent(30000, 60000, 2)).toBeNull();
    expect(savingsPercent(30000, 70000, 2)).toBeNull();
    expect(savingsPercent(null, 59000, 2)).toBeNull();
    expect(packSummary(null, 59000, 2, 1, CLASE)).toBe('$ 29.500 por clase');
  });
  it('divides by classes × people in a pack for several people', () => {
    // 4 classes × 2 people = 8 class-seats: 200.000 / 8 = 25.000 each
    expect(pricePerClass(200000, 4, 2)).toBe(25000);
    expect(savingsPercent(30000, 200000, 4, 2)).toBe(17);
    expect(packSummary(30000, 200000, 4, 2, CLASE)).toBe(
      '$ 25.000 por clase por persona · ahorrás 17 % ($ 5.000 menos por clase)',
    );
    expect(savingsPerClass(30000, 200000, 4, 2)).toBe(5000);
  });
  it('hides a tiny saving that rounds to 0 %', () => {
    expect(savingsPercent(30000, 59900, 2)).toBeNull();
    expect(savingsPerClass(30000, 59900, 2)).toBeNull();
  });
  it('shows no saving in pesos without a single price or when the pack costs more', () => {
    expect(savingsPerClass(null, 59000, 2)).toBeNull();
    expect(savingsPerClass(30000, 70000, 2)).toBeNull();
  });
});

describe('classesLabel', () => {
  it('counts the classes of a one-person pack', () => {
    expect(classesLabel(1, 1, CLASE)).toBe('1 clase');
    expect(classesLabel(4, 1, CLASE)).toBe('4 clases');
  });
  it('spells out classes × people in a couple pack', () => {
    expect(classesLabel(4, 2, CLASE)).toBe('4 clases × 2 personas = 8 clases');
    expect(classesLabel(1, 3, CLASE)).toBe('1 clase × 3 personas = 3 clases');
  });
});

describe('parseWholeNumber', () => {
  it('accepts digits with thousands dots and rejects the rest', () => {
    expect(parseWholeNumber('110.000')).toBe(110000);
    expect(parseWholeNumber(' 30 ')).toBe(30);
    expect(parseWholeNumber('')).toBeNull();
    expect(parseWholeNumber('12,5')).toBeNull();
    expect(parseWholeNumber('-3')).toBeNull();
    expect(parseWholeNumber('abc')).toBeNull();
  });
});

describe('validatePrice', () => {
  it('requires a price above zero', () => {
    expect(validatePrice('0')).toBeDefined();
    expect(validatePrice('')).toBeDefined();
    expect(validatePrice('30000')).toBeUndefined();
    expect(validatePrice('999999999')).toBeDefined();
  });
});

describe('validatePack', () => {
  const ok = {
    name: '',
    conditions: '',
    quantity: '4',
    price: '110000',
    validityDays: '30',
    peoplePerClass: '1',
  };
  it('accepts a good pack, with or without name and conditions', () => {
    expect(validatePack(ok, CLASE)).toEqual({});
    expect(
      validatePack({ ...ok, name: 'Promo verano', conditions: 'Válido de lunes a viernes' }, CLASE),
    ).toEqual({});
  });
  it('needs at least 2 classes', () => {
    expect(validatePack({ ...ok, quantity: '1' }, CLASE).quantity).toBeDefined();
  });
  it('does not mind two packs of the same size', () => {
    // The size is no longer unique: "Pack de 4" and "Promo 4 clases" can coexist.
    expect(validatePack(ok, CLASE).quantity).toBeUndefined();
  });
  it('limits the name to 40 characters and the conditions to 200', () => {
    expect(validatePack({ ...ok, name: 'a'.repeat(40) }, CLASE).name).toBeUndefined();
    expect(validatePack({ ...ok, name: 'a'.repeat(41) }, CLASE).name).toBeDefined();
    expect(validatePack({ ...ok, conditions: 'a'.repeat(200) }, CLASE).conditions).toBeUndefined();
    expect(validatePack({ ...ok, conditions: 'a'.repeat(201) }, CLASE).conditions).toBeDefined();
  });
  it('allows 1 to 10 people per class', () => {
    expect(validatePack({ ...ok, peoplePerClass: '2' }, CLASE).peoplePerClass).toBeUndefined();
    expect(validatePack({ ...ok, peoplePerClass: '10' }, CLASE).peoplePerClass).toBeUndefined();
    expect(validatePack({ ...ok, peoplePerClass: '0' }, CLASE).peoplePerClass).toBeDefined();
    expect(validatePack({ ...ok, peoplePerClass: '11' }, CLASE).peoplePerClass).toBeDefined();
    expect(validatePack({ ...ok, peoplePerClass: '' }, CLASE).peoplePerClass).toBeDefined();
  });
  it('labels packs for several people only', () => {
    expect(peopleLabel(1, CLASE)).toBeNull();
    expect(peopleLabel(2, CLASE)).toBe('2 personas por clase');
  });
  it('names a pack "Pack de n" by default', () => {
    expect(defaultPackName(4)).toBe('Pack de 4');
  });
  it('checks price and validity', () => {
    const errors = validatePack({ ...ok, price: '0', validityDays: '0' }, CLASE);
    expect(errors.price).toBeDefined();
    expect(errors.validityDays).toBeDefined();
    expect(validatePack({ ...ok, validityDays: '400' }, CLASE).validityDays).toBeDefined();
  });
});

describe('packName', () => {
  const turno = { singular: 'turno', plural: 'turnos', gender: 'm' } as const;
  it('rebuilds the single price name from the shop word', () => {
    const single = { kind: 'single', name: 'Clase suelta' } as const;
    expect(packName(single, CLASE)).toBe('Clase suelta');
    expect(packName(single, turno)).toBe('Turno suelto');
  });
  it('keeps the name the teacher gave to a pack', () => {
    expect(packName({ kind: 'pack', name: 'Promo verano' }, turno)).toBe('Promo verano');
  });
});

describe('moveItem', () => {
  it('swaps with the neighbour and stops at the edges', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});
