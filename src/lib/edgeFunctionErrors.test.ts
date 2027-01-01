import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const FUNCTIONS = join(__dirname, '../../supabase/functions');

/** Every non-test source file of every Edge Function (`_shared` included). */
function functionSources(): { file: string; source: string }[] {
  return readdirSync(FUNCTIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((dir) =>
      readdirSync(join(FUNCTIONS, dir.name))
        .filter((name) => name.endsWith('.ts') && !name.includes('.test.'))
        .map((name) => {
          const file = `${dir.name}/${name}`;
          return { file, source: readFileSync(join(FUNCTIONS, file), 'utf8') };
        }),
    );
}

// CodeQL js/stack-trace-exposure: internal error text goes to console.error, the response only
// carries a stable error code.
describe('Edge Function error responses', () => {
  it('finds the functions', () => {
    expect(functionSources().length).toBeGreaterThan(3);
  });

  it.each(functionSources())('$file does not put error internals in a response', ({ source }) => {
    expect(source).not.toMatch(/\bdetail\s*:/);
    // reply(...) / Response bodies built from an exception or a database error message.
    expect(source).not.toMatch(/reply\([^)]*(\.message|String\(cause\)|String\(error\)|\.stack)/);
  });
});
