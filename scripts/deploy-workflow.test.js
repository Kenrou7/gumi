const fs = require('fs');
const path = require('path');

const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/deploy.yml'), 'utf8');

// Lines of one job: from "  <name>:" up to the next two-space-indented key.
function jobLines(name) {
  const lines = workflow.split('\n');
  const start = lines.indexOf(`  ${name}:`);
  if (start === -1) throw new Error(`Job ${name} not found in deploy.yml`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return end === -1 ? rest : rest.slice(0, end);
}

function needsOf(name) {
  const line = jobLines(name).find((l) => /^ {4}needs:/.test(l));
  return line ? line.replace(/^ {4}needs:\s*/, '').trim() : null;
}

describe('deploy workflow', () => {
  it('publishes the web depending only on the migrations', () => {
    // A failing optional job (auth-config, functions) once blocked the web: nothing reached
    // production for a day (7zRvHXuy). Those jobs turn red, they never gate the site.
    expect(needsOf('web')).toBe('migrate');
  });

  it('keeps the optional jobs independent of each other', () => {
    expect(needsOf('functions')).toBe('migrate');
    expect(needsOf('auth-config')).toBe('migrate');
  });
});
