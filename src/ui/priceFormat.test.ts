import { applyPriceEdit, formatPrice, parsePrice, toCanonicalPrice } from './priceFormat';

/** Applies one edit at the caret marked "|" in `before`; returns the result with its caret marked. */
function edit(before: string, op: { insert?: string; backspace?: boolean }) {
  const at = before.indexOf('|');
  const text = before.replace('|', '');
  const raw = op.backspace
    ? text.slice(0, at - 1) + text.slice(at)
    : text.slice(0, at) + (op.insert ?? '') + text.slice(at);
  const result = applyPriceEdit(text, raw, undefined, { start: at, end: at });
  return {
    ...result,
    marked: `${result.display.slice(0, result.caret)}|${result.display.slice(result.caret)}`,
  };
}

describe('toCanonicalPrice', () => {
  it('ignores everything but digits and one comma', () => {
    expect(toCanonicalPrice('12ab3')).toBe('123');
    expect(toCanonicalPrice('$ 1.234')).toBe('1234');
    expect(toCanonicalPrice('1,2,3')).toBe('1,23');
    expect(toCanonicalPrice('1,,5')).toBe('1,5');
  });
  it('accepts a pasted "1.234,5"', () => {
    expect(toCanonicalPrice('1.234,5')).toBe('1234,5');
  });
  it('drops leading zeros but keeps a lone zero', () => {
    expect(toCanonicalPrice('000')).toBe('0');
    expect(toCanonicalPrice('0100')).toBe('100');
  });
  it('turns a leading comma into "0,"', () => {
    expect(toCanonicalPrice(',5')).toBe('0,5');
  });
  it('limits decimals and can forbid them', () => {
    expect(toCanonicalPrice('1,999')).toBe('1,99');
    expect(toCanonicalPrice('1,5', 0)).toBe('1');
  });
});

describe('formatPrice / parsePrice', () => {
  it('shows "$" and thousands dots', () => {
    expect(formatPrice('')).toBe('');
    expect(formatPrice('0')).toBe('$ 0');
    expect(formatPrice('1000')).toBe('$ 1.000');
    expect(formatPrice('1234567,5')).toBe('$ 1.234.567,5');
  });
  it('parses the canonical text to the stored number', () => {
    expect(parsePrice('1000')).toBe(1000);
    expect(parsePrice('1234,5')).toBe(1234.5);
    expect(parsePrice('')).toBeNull();
  });
});

describe('applyPriceEdit', () => {
  it('typing 1000 ends as "$ 1.000"', () => {
    let display = '';
    for (const digit of '1000') display = applyPriceEdit(display, display + digit).display;
    expect(display).toBe('$ 1.000');
  });
  it('deleting one of several equal digits keeps the caret where the deletion was', () => {
    expect(edit('$ 30.0|00', { backspace: true }).marked).toBe('$ 3.0|00');
    expect(edit('$ 30.0|00', { insert: '5' }).marked).toBe('$ 300.5|00');
  });
  it('without the previous caret it still handles typing at the end', () => {
    expect(applyPriceEdit('$ 100', '$ 1000').caret).toBe('$ 1.000'.length);
  });
  it('typing at the end keeps the caret at the end', () => {
    expect(edit('$ 100|', { insert: '0' }).marked).toBe('$ 1.000|');
  });
  it('deleting any 0 of "1.000" leaves 100', () => {
    expect(edit('$ 1.0|00', { backspace: true }).display).toBe('$ 100');
    expect(edit('$ 1.00|0', { backspace: true }).display).toBe('$ 100');
    expect(edit('$ 1.000|', { backspace: true }).display).toBe('$ 100');
  });
  it('deleting the 1 of "1.000" leaves 0', () => {
    expect(edit('$ 1|.000', { backspace: true }).display).toBe('$ 0');
  });
  it('does not send the caret to the end when deleting in the middle', () => {
    expect(edit('$ 1.2|34.567', { backspace: true }).marked).toBe('$ 1|34.567');
    expect(edit('$ 12.3|45', { backspace: true }).marked).toBe('$ 1.2|45');
  });
  it('typing in the middle keeps the caret after the new digit', () => {
    expect(edit('$ 1|00', { insert: '5' }).marked).toBe('$ 1.5|00');
  });
  it('backspace over a dot leaves the number and the caret before the dot', () => {
    const result = edit('$ 1.|000', { backspace: true });
    expect(result.display).toBe('$ 1.000');
    expect(result.marked).toBe('$ 1|.000');
  });
  it('ignores letters and a second comma', () => {
    expect(edit('$ 12|', { insert: 'a' }).display).toBe('$ 12');
    expect(edit('$ 12,5|', { insert: ',' }).display).toBe('$ 12,5');
  });
  it('allows a trailing comma while typing decimals', () => {
    expect(edit('$ 12|', { insert: ',' }).display).toBe('$ 12,');
  });
  it('clearing everything gives an empty field', () => {
    expect(applyPriceEdit('$ 5', '').display).toBe('');
  });
});
