import { darkRuns, qrMatrix, qrSvg } from './qr';

describe('qrMatrix', () => {
  it('is square and has the finder pattern in the corners', () => {
    const matrix = qrMatrix('https://gumi.app/estudio-gumi');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
    const last = matrix.length - 1;
    // Top-left, top-right and bottom-left finder squares start with a dark module.
    expect(matrix[0]?.[0]).toBe(true);
    expect(matrix[0]?.[last]).toBe(true);
    expect(matrix[last]?.[0]).toBe(true);
    expect(matrix[last]?.[last]).toBe(false);
  });

  it('is deterministic', () => {
    expect(qrMatrix('a')).toEqual(qrMatrix('a'));
  });
});

describe('darkRuns', () => {
  it('merges consecutive dark modules per row', () => {
    const matrix = [
      [true, true, false, true],
      [false, false, false, false],
      [true, true, true, true],
    ];
    expect(darkRuns(matrix)).toEqual([
      { row: 0, col: 0, length: 2 },
      { row: 0, col: 3, length: 1 },
      { row: 2, col: 0, length: 4 },
    ]);
  });
});

describe('qrSvg', () => {
  it('is a white square with the dark runs, including the quiet zone', () => {
    const svg = qrSvg('https://gumi.app/estudio-gumi');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('fill="#fff"');
    expect(svg).toContain('<rect x="4" y="4"');
  });
});
