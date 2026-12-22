const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ci = fs.readFileSync(path.join(__dirname, '../.github/workflows/ci.yml'), 'utf8');

function jobBlock(name) {
  const lines = ci.split('\n');
  const start = lines.indexOf(`  ${name}:`);
  if (start === -1) throw new Error(`Job ${name} not found in ci.yml`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^ {2}\S/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

describe('ci workflow', () => {
  it('deploys from its last job, with its own deploy.yml, only from a push to main or dev', () => {
    const deploy = jobBlock('deploy');
    expect(deploy).toContain('uses: ./.github/workflows/deploy.yml');
    expect(deploy).toContain('secrets: inherit');
    expect(deploy).toContain("github.event_name == 'push'");
    expect(deploy).toContain("github.ref == 'refs/heads/main' || github.ref == 'refs/heads/dev'");
    expect(deploy).toContain('!github.event.repository.fork');
  });

  it('deploys only with the tests green or proven by the merged PR', () => {
    const deploy = jobBlock('deploy');
    expect(deploy).toContain("needs.gate.outputs.verified == 'true'");
    expect(deploy).toContain("needs.check.result == 'success' && needs.e2e.result == 'success'");
  });

  it('cancels the old run of a PR when a new push arrives, never a push to main or dev', () => {
    expect(ci).toContain("cancel-in-progress: ${{ github.event_name == 'pull_request' }}");
    expect(ci).toContain('github.event.pull_request.number || github.sha');
  });

  it('runs the full e2e only for main, and names the job after its scope for the gate', () => {
    expect(jobBlock('e2e')).toContain("== 'main' && 'full' || 'smoke'");
    expect(jobBlock('check')).toContain('name: check');
  });

  it('pins every third-party action to a commit SHA and runs wrangler from the lockfile', () => {
    const dir = path.join(__dirname, '../.github');
    const yml = [
      ...fs.readdirSync(path.join(dir, 'workflows')).map((f) => path.join(dir, 'workflows', f)),
      path.join(dir, 'actions/e2e/action.yml'),
    ];
    for (const file of yml) {
      const text = fs.readFileSync(file, 'utf8');
      for (const [, ref] of text.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)) {
        if (ref.startsWith('./')) continue;
        expect(`${path.basename(file)}: ${ref}`).toMatch(/@[0-9a-f]{40}$/);
      }
      expect(text).not.toMatch(/npx --yes|wrangler@/);
    }
    const pkg = require('../package.json');
    expect(pkg.devDependencies.wrangler).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('skips docs and agent notes on PRs', () => {
    expect(ci).toContain("- 'docs/**'");
    expect(ci).toContain("- '.agent/**'");
  });
});

// A `gh` stand-in: answers each API path from a JSON fixture and applies the --jq filter with jq.
function runGate({ fixtures, branch = 'dev' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-'));
  fs.writeFileSync(
    path.join(dir, 'gh'),
    `#!/usr/bin/env bash
args=("$@"); filter=.; route=
for ((i=0;i<\${#args[@]};i++)); do
  case "\${args[i]}" in
    api|--paginate) ;;
    --jq) filter="\${args[i+1]}"; i=$((i+1)) ;;
    *) route="\${args[i]}" ;;
  esac
done
file="$FIXTURES/$(echo "$route" | tr '/.' '__')"
[ -f "$file" ] || { echo "no fixture for $route" >&2; exit 1; }
jq -r "$filter" "$file"
`,
    { mode: 0o755 },
  );
  for (const [route, body] of Object.entries(fixtures)) {
    fs.writeFileSync(path.join(dir, route.replace(/[/.]/g, '_')), JSON.stringify(body));
  }
  const out = path.join(dir, 'out');
  const result = spawnSync('bash', [path.join(__dirname, 'ci-gate.sh')], {
    env: {
      PATH: `${dir}:${process.env.PATH}`,
      FIXTURES: dir,
      GITHUB_OUTPUT: out,
      REPO: 'o/r',
      SHA: 'merged',
      BRANCH: branch,
    },
    encoding: 'utf8',
  });
  const written = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  return {
    status: result.status,
    verified: /verified=(\w+)/.exec(written)?.[1],
    stderr: result.stderr,
  };
}

const merged = (base = 'dev') => [
  { number: 7, merged_at: '2026-01-01', base: { ref: base }, head: { sha: 'head' } },
];
const files = (...names) => names.map((filename) => ({ filename }));
const checks = (...names) => ({
  check_runs: names.map((name) => ({ name, conclusion: 'success' })),
});

function fixtures(overrides = {}) {
  return {
    'repos/o/r/commits/merged/pulls': merged(),
    'repos/o/r/pulls/7/files': files('src/a.ts'),
    'repos/o/r/commits/merged': { parents: [{ sha: 'parent' }] },
    'repos/o/r/compare/parent...head': { status: 'ahead' },
    'repos/o/r/commits/head/check-runs': checks('check', 'e2e (smoke)'),
    ...overrides,
  };
}

describe('ci-gate.sh', () => {
  it('skips the tests for the merge of a PR that passed and was up to date', () => {
    expect(runGate({ fixtures: fixtures() }).verified).toBe('true');
  });

  it('runs the tests for a push that is not the merge of a PR', () => {
    const result = runGate({ fixtures: fixtures({ 'repos/o/r/commits/merged/pulls': [] }) });
    expect(result.verified).toBe('false');
  });

  it('ignores a PR merged into another branch', () => {
    const result = runGate({
      fixtures: fixtures({ 'repos/o/r/commits/merged/pulls': merged('main') }),
    });
    expect(result.verified).toBe('false');
  });

  it('runs the tests when the PR was behind the base (what landed was never tested)', () => {
    const result = runGate({
      fixtures: fixtures({ 'repos/o/r/compare/parent...head': { status: 'diverged' } }),
    });
    expect(result.verified).toBe('false');
  });

  it('runs the tests when the e2e or check job did not pass on the PR', () => {
    expect(
      runGate({ fixtures: fixtures({ 'repos/o/r/commits/head/check-runs': checks('check') }) })
        .verified,
    ).toBe('false');
    expect(
      runGate({
        fixtures: fixtures({ 'repos/o/r/commits/head/check-runs': checks('e2e (smoke)') }),
      }).verified,
    ).toBe('false');
  });

  it('lets the release to main skip only with the full e2e, not the smoke one', () => {
    const base = { 'repos/o/r/commits/merged/pulls': merged('main') };
    const smoke = runGate({ branch: 'main', fixtures: fixtures(base) });
    expect(smoke.verified).toBe('false');
    const full = runGate({
      branch: 'main',
      fixtures: fixtures({
        ...base,
        'repos/o/r/commits/head/check-runs': checks('check', 'e2e (full)'),
      }),
    });
    expect(full.verified).toBe('true');
  });

  it('needs no tests for a PR that only touches docs or .agent', () => {
    const result = runGate({
      fixtures: fixtures({
        'repos/o/r/pulls/7/files': files('docs/DEPLOY.md', '.agent/config.toml', 'README.md'),
        'repos/o/r/compare/parent...head': { status: 'diverged' },
        'repos/o/r/commits/head/check-runs': checks(),
      }),
    });
    expect(result.verified).toBe('true');
  });

  it('does not treat a PR that also touches code as docs-only', () => {
    const result = runGate({
      fixtures: fixtures({
        'repos/o/r/pulls/7/files': files('docs/DEPLOY.md', 'src/a.ts'),
        'repos/o/r/commits/head/check-runs': checks(),
      }),
    });
    expect(result.verified).toBe('false');
  });
});
