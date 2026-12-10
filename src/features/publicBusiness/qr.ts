import makeQr from 'qrcode-generator';

/** Quiet zone around the code, in modules (the QR spec asks for 4 so scanners lock on). */
export const QUIET_ZONE = 4;

function buildQr(text: string) {
  // Type 0 = pick the smallest version that fits; "M" error correction survives a bit of wear.
  const qr = makeQr(0, 'M');
  qr.addData(text);
  qr.make();
  return qr;
}

/** The code as rows of dark/light modules (no quiet zone). */
export function qrMatrix(text: string): boolean[][] {
  const qr = buildQr(text);
  const size = qr.getModuleCount();
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => qr.isDark(row, col)),
  );
}

export type DarkRun = { row: number; col: number; length: number };

/** Horizontal runs of dark modules: far fewer views to render than one per module. */
export function darkRuns(matrix: boolean[][]): DarkRun[] {
  const runs: DarkRun[] = [];
  matrix.forEach((cells, row) => {
    let start = -1;
    cells.forEach((dark, col) => {
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        runs.push({ row, col: start, length: col - start });
        start = -1;
      }
    });
    if (start >= 0) runs.push({ row, col: start, length: cells.length - start });
  });
  return runs;
}

/** A standalone SVG (black on white, with quiet zone) to download and print. */
export function qrSvg(text: string): string {
  const matrix = qrMatrix(text);
  const total = matrix.length + QUIET_ZONE * 2;
  const rects = darkRuns(matrix)
    .map(
      (run) =>
        `<rect x="${run.col + QUIET_ZONE}" y="${run.row + QUIET_ZONE}" width="${run.length}" height="1"/>`,
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="1024" height="1024" shape-rendering="crispEdges">` +
    `<rect width="${total}" height="${total}" fill="#fff"/><g fill="#000">${rects}</g></svg>`
  );
}
