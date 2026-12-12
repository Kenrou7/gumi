const { join } = require('node:path');

const { resolveFile } = require('./serve-dist-lib.cjs');

const DIST = '/out';
const FILES = new Set(
  ['index.html', 'explorar.html', 'profe/index.html', 'profe/ajustes.html', '_expo/app.js'].map(
    (file) => join(DIST, file),
  ),
);
const isFile = (file) => FILES.has(file);
const resolve = (path) => resolveFile(DIST, path, isFile);

describe('resolveFile', () => {
  it('serves the home page at the root', () => {
    expect(resolve('/')).toEqual({ file: join(DIST, 'index.html'), status: 200 });
  });
  it('serves real files and pages with or without .html', () => {
    expect(resolve('/_expo/app.js').file).toBe(join(DIST, '_expo/app.js'));
    expect(resolve('/explorar').file).toBe(join(DIST, 'explorar.html'));
    expect(resolve('/profe/').file).toBe(join(DIST, 'profe/index.html'));
    expect(resolve('/profe/ajustes').file).toBe(join(DIST, 'profe/ajustes.html'));
  });
  it('sends an unknown top-level path to the business page', () => {
    expect(resolve('/yoga-norte')).toEqual({ file: join(DIST, '[slug].html'), status: 200 });
  });
  it('answers 404 for unknown nested paths and never leaves the export', () => {
    expect(resolve('/profe/nada').status).toBe(404);
    for (const path of ['/../secret', '/a/../../secret', '/../../etc/passwd']) {
      expect(resolve(path).file.startsWith(`${DIST}/`)).toBe(true);
    }
  });
});
