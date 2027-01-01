import {
  describeException,
  exceptionConflict,
  formatWindows,
  overlappingPairs,
  toMinutes,
  validateExceptionDraft,
  validateWindow,
  validateWindows,
  type AvailabilityException,
} from './availabilityLogic';

const w = (start: string, end: string) => ({ start, end });

describe('validateWindow', () => {
  it('accepts a normal window and one that ends at midnight', () => {
    expect(validateWindow(w('08:00', '09:00'))).toEqual({});
    expect(validateWindow(w('20:00', '24:00'))).toEqual({});
  });

  it.each([
    ['09:00', '09:00'],
    ['09:00', '08:00'],
    ['', '09:00'],
    ['08:00', ''],
    ['24:00', '24:00'],
    ['25:00', '26:00'],
  ])('rejects %s to %s', (start, end) => {
    expect(Object.keys(validateWindow(w(start, end))).length).toBeGreaterThan(0);
  });
});

describe('overlappingPairs', () => {
  it('lets windows touch at the edge', () => {
    expect(overlappingPairs([w('08:00', '09:00'), w('09:00', '10:00')])).toEqual([]);
  });

  it('finds overlaps whatever the order', () => {
    expect(overlappingPairs([w('16:00', '20:00'), w('08:00', '17:00')])).toEqual([[0, 1]]);
    expect(overlappingPairs([w('08:00', '20:00'), w('10:00', '11:00')])).toEqual([[0, 1]]);
  });

  it('ignores half-written windows', () => {
    expect(overlappingPairs([w('08:00', '09:00'), w('0', '')])).toEqual([]);
  });
});

describe('validateWindows', () => {
  it('flags the second window of an overlapping pair, naming the first', () => {
    expect(validateWindows([w('08:00', '10:00'), w('09:00', '11:00')])).toEqual({
      1: 'Se pisa con la franja 1.',
    });
  });

  it('is empty when everything is fine', () => {
    expect(validateWindows([w('08:00', '09:00'), w('16:00', '20:00')])).toEqual({});
  });
});

describe('toMinutes', () => {
  it('reads 24:00 only as an end', () => {
    expect(toMinutes('24:00')).toBeNull();
    expect(toMinutes('24:00', true)).toBe(1440);
    expect(toMinutes('00:05')).toBe(5);
  });
});

describe('formatWindows', () => {
  it('lists the windows in time order', () => {
    expect(formatWindows([w('16:00', '20:00'), w('08:00', '09:00')])).toBe(
      '8:00 a 9:00 · 16:00 a 20:00',
    );
  });
  it('says there is no service on an empty day', () => {
    expect(formatWindows([])).toBe('Sin atención');
  });
});

describe('exceptions', () => {
  const closed: AvailabilityException = {
    id: '1',
    day: '2027-03-05',
    kind: 'closed',
    window: null,
  };
  const extra: AvailabilityException = {
    id: '2',
    day: '2027-03-12',
    kind: 'extra',
    window: w('10:00', '12:00'),
  };

  it('describes each kind', () => {
    expect(describeException(closed)).toBe('05/03/2027 · Cerrado');
    expect(describeException(extra)).toBe('12/03/2027 · Franja extra de 10:00 a 12:00');
  });

  it('asks for a day that is not in the past', () => {
    const draft = { day: '', kind: 'closed' as const, window: w('', '') };
    expect(validateExceptionDraft(draft, '2027-03-01').day).toBeDefined();
    expect(validateExceptionDraft({ ...draft, day: '2027-02-28' }, '2027-03-01').day).toBeDefined();
    expect(validateExceptionDraft({ ...draft, day: '2027-03-01' }, '2027-03-01')).toEqual({});
  });

  it('checks the hours only for an extra window', () => {
    const draft = { day: '2027-03-12', kind: 'extra' as const, window: w('12:00', '10:00') };
    expect(validateExceptionDraft(draft, '2027-03-01').end).toBeDefined();
    expect(validateExceptionDraft({ ...draft, kind: 'closed' }, '2027-03-01')).toEqual({});
  });

  it('refuses what the database would refuse', () => {
    const closing = (day: string) => ({ day, kind: 'closed' as const, window: w('', '') });
    const extraOn = (day: string, start: string, end: string) => ({
      day,
      kind: 'extra' as const,
      window: w(start, end),
    });
    expect(exceptionConflict(closing('2027-03-05'), [closed])).not.toBeNull();
    expect(exceptionConflict(extraOn('2027-03-05', '10:00', '11:00'), [closed])).not.toBeNull();
    expect(exceptionConflict(closing('2027-03-12'), [extra])).not.toBeNull();
    expect(exceptionConflict(extraOn('2027-03-12', '11:00', '13:00'), [extra])).not.toBeNull();
    expect(exceptionConflict(extraOn('2027-03-12', '12:00', '13:00'), [extra])).toBeNull();
    expect(exceptionConflict(closing('2027-03-06'), [closed, extra])).toBeNull();
  });
});
