import {
  addedExpiryText,
  dayMonth,
  expiriesText,
  removalBreakdown,
  removalText,
  type CreditExpiry,
} from './creditExpiries';

const two: CreditExpiry[] = [
  { expiresOn: '2027-01-15', credits: 3 },
  { expiresOn: '2027-01-30', credits: 2 },
];
const three: CreditExpiry[] = [...two, { expiresOn: '2027-02-10', credits: 1 }];

describe('dayMonth', () => {
  it('drops the leading zeros', () => {
    expect(dayMonth('2027-01-05')).toBe('5/1');
    expect(dayMonth('2027-12-31')).toBe('31/12');
  });
});

describe('expiriesText', () => {
  it('lists every date when there are two or fewer', () => {
    expect(expiriesText(two)).toBe('Vencen: 3 el 15/1 · 2 el 30/1');
  });
  it('shows the first two and how many more', () => {
    expect(expiriesText(three)).toBe('Vencen: 3 el 15/1 · 2 el 30/1 · +1 más');
  });
  it('says there are none', () => {
    expect(expiriesText([])).toBe('Sin créditos vigentes');
  });
});

describe('removalBreakdown', () => {
  it('takes from the closest date first', () => {
    expect(removalBreakdown(three, 2)).toEqual([{ expiresOn: '2027-01-15', credits: 2 }]);
  });
  it('spills into the next dates once one runs out', () => {
    expect(removalBreakdown(three, 4)).toEqual([
      { expiresOn: '2027-01-15', credits: 3 },
      { expiresOn: '2027-01-30', credits: 1 },
    ]);
  });
  it('takes everything when asked for the whole balance', () => {
    expect(removalBreakdown(three, 6).map((t) => t.credits)).toEqual([3, 2, 1]);
  });
  it('returns nothing for 0', () => {
    expect(removalBreakdown(three, 0)).toEqual([]);
  });
});

describe('removalText', () => {
  it('names the single date', () => {
    expect(removalText(three, 3)).toBe('Se quitan de los que vencen el 15/1');
  });
  it('gives the count per date when it crosses more than one', () => {
    expect(removalText(three, 4)).toBe('Se quitan 3 del 15/1 y 1 del 30/1');
    expect(removalText(three, 6)).toBe('Se quitan 3 del 15/1, 2 del 30/1 y 1 del 10/2');
  });
  it('is empty with nothing to remove', () => {
    expect(removalText(three, 0)).toBe('');
  });
});

describe('addedExpiryText', () => {
  it('rewrites the date line for the new credits', () => {
    expect(addedExpiryText(3, 'Vencen el 26/1')).toBe('Los 3 nuevos vencen el 26/1');
  });
  it('is empty when the days are not valid', () => {
    expect(addedExpiryText(3, '')).toBe('');
  });
});
