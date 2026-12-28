import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const SRC = join(__dirname, '..');
// A text "Cerrar" button (not IconButton) at the bottom of a modal is what Dani asked to remove:
// every modal closes with the X of ModalHeader.
const TEXT_CLOSE_BUTTON = /<Button\b[^>]*\blabel=["']Cerrar["']/s;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
  });
}

describe('modal close button', () => {
  it('no screen has a text Button labelled "Cerrar" (use the ModalHeader X)', () => {
    const offenders = sourceFiles(SRC).filter((file) =>
      TEXT_CLOSE_BUTTON.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
