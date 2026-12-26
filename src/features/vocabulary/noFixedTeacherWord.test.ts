import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Screens seen by whoever books. The business side may say "profe"; these never do:
// each business names what it offers, and "el comercio" is who attends (DCd1O3R2).
const CLIENT_DIRS = [
  'publicBusiness',
  'checkout',
  'explore',
  'myBookings',
  'myBusinesses',
  'payment',
];

// The role value ('profe') and routes are code, not visible text.
const ALLOWED = /['"`]profe['"`]|\/profe|\.role|Profe[A-Z]|profe[A-Z_]/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [path] : [];
  });
}

describe('client-side texts', () => {
  it('never say "profe" as a fixed word', () => {
    const offenders = CLIENT_DIRS.flatMap((name) =>
      sourceFiles(join(__dirname, '..', name)).flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .map((line, index) => ({ file, line, number: index + 1 }))
          .filter(({ line }) => /\bprofe\b/i.test(line) && !ALLOWED.test(line)),
      ),
    ).map(({ file, number, line }) => `${file}:${number}: ${line.trim()}`);

    expect(offenders).toEqual([]);
  });
});
