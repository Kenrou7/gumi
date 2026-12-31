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

const { spawnSync } = require('child_process');

const PROD_REF = 'opgxdekskpyxpzfolshj';
const DEV_REF = 'mnbzykabnqwaulhlhbdf';

function checkTarget(env) {
  const result = spawnSync('bash', [path.join(__dirname, 'check-deploy-target.sh')], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
  return result.status;
}

describe('check-deploy-target.sh', () => {
  it('lets dev deploy only to the dev project and the dev URL', () => {
    const dev = { DEPLOY_ENV: 'development', SUPABASE_PROJECT_REF: DEV_REF };
    expect(checkTarget({ ...dev, APP_URL: 'https://dev.gumi.ar' })).toBe(0);
    expect(checkTarget({ ...dev, APP_URL: 'https://gumi.ar' })).not.toBe(0);
  });

  it('stops dev when its secret fell back to the production project', () => {
    const env = {
      DEPLOY_ENV: 'development',
      SUPABASE_PROJECT_REF: PROD_REF,
      APP_URL: 'https://dev.gumi.ar',
    };
    expect(checkTarget(env)).not.toBe(0);
  });

  it('stops production when it points to another project, and unknown environments', () => {
    expect(checkTarget({ DEPLOY_ENV: 'production', SUPABASE_PROJECT_REF: PROD_REF })).toBe(0);
    expect(checkTarget({ DEPLOY_ENV: 'production', SUPABASE_PROJECT_REF: DEV_REF })).not.toBe(0);
    expect(checkTarget({ DEPLOY_ENV: 'staging', SUPABASE_PROJECT_REF: DEV_REF })).not.toBe(0);
  });
});

function setTestPasswords(env, dbUrl = 'postgresql://nowhere') {
  return spawnSync('bash', [path.join(__dirname, 'set-test-passwords.sh'), dbUrl], {
    env: { PATH: process.env.PATH, ...env },
    encoding: 'utf8',
  });
}

describe('test accounts password', () => {
  it('is not in the seed: the repo is public', () => {
    const seed = fs.readFileSync(path.join(__dirname, '../supabase/seed.sql'), 'utf8');
    const crypts = seed.match(/extensions\.crypt\(([^,]+),/g) ?? [];
    expect(crypts.length).toBeGreaterThan(0);
    for (const call of crypts) expect(call).toContain('gen_random_uuid()');
  });

  it('is never set in production', () => {
    const result = setTestPasswords({ DEPLOY_ENV: 'production', SEED_TEST_PASSWORD: 'x' });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain('nunca se tocan en producción');
  });

  it('fails when the secret is missing instead of leaving the accounts as they were', () => {
    const result = setTestPasswords({ DEPLOY_ENV: 'development' });
    expect(result.status).not.toBe(0);
    expect(result.stdout).toContain('Falta SEED_TEST_PASSWORD');
  });

  it('is set again on every dev deploy, only there, and never holds back the web', () => {
    const job = jobLines('test-accounts').join('\n');
    expect(job).toContain('environment: development');
    expect(job).not.toContain("refs/heads/main'");
    expect(job).toContain('scripts/set-test-passwords.sh');
    expect(needsOf('test-accounts')).toBe('migrate');
    expect(needsOf('web')).toBe('migrate');
    expect(jobLines('seed').join('\n')).toContain('scripts/set-test-passwords.sh');
  });
});

describe('deploy workflow', () => {
  it('picks the Environment from the branch and only deploys main and dev', () => {
    expect(workflow).toContain("== 'dev' && 'development' || 'production'");
    for (const name of ['migrate', 'functions', 'auth-config', 'web']) {
      const job = jobLines(name).join('\n');
      expect(job).toContain("github.ref == 'refs/heads/main' || github.ref == 'refs/heads/dev'");
    }
  });

  it('is a reusable workflow, so each branch deploys with its own deploy.yml', () => {
    // `workflow_run` always loads the file of the default branch: a change to deploy.yml in dev
    // was first used by production (18/12).
    expect(workflow).toContain('workflow_call:');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).not.toContain('workflow_run');
  });

  it('never runs from a pull request or a fork: every job requires a push or a manual run', () => {
    for (const name of ['migrate', 'functions', 'auth-config', 'web', 'test-accounts']) {
      expect(jobLines(name).join('\n')).toContain(
        "github.event_name == 'push' || github.event_name == 'workflow_dispatch'",
      );
    }
  });

  it('checks the deploy target in every job that touches an environment', () => {
    for (const name of ['migrate', 'seed', 'test-accounts', 'functions', 'auth-config', 'web']) {
      expect(jobLines(name).join('\n')).toContain('scripts/check-deploy-target.sh');
    }
  });

  it('never seeds production: the seed job checks the environment before touching the database', () => {
    const lines = jobLines('seed').join('\n');
    expect(lines.indexOf('"$DEPLOY_ENV" != "development"')).toBeGreaterThan(-1);
    expect(lines.indexOf('"$DEPLOY_ENV" != "development"')).toBeLessThan(lines.indexOf('psql'));
  });

  it('publishes the web depending only on the migrations', () => {
    // A failing optional job (auth-config, functions) once blocked the web: nothing reached
    // production for a day (7zRvHXuy). Those jobs turn red, they never gate the site.
    expect(needsOf('web')).toBe('migrate');
  });

  it('calls the published Edge Functions for real, only in dev, without gating the web', () => {
    const job = jobLines('smoke').join('\n');
    expect(job).toContain('environment: development');
    expect(job).not.toContain("refs/heads/main'");
    expect(job).toContain('scripts/check-deploy-target.sh');
    expect(job).toContain('scripts/smoke-dev.sh');
    expect(needsOf('smoke')).toBe('[functions, test-accounts, web]');
    expect(job).toContain("needs.functions.result == 'success'");
    expect(job).toContain("needs.web.result == 'success'");
    expect(job).toContain('secrets.SEED_TEST_PASSWORD');
    expect(needsOf('web')).toBe('migrate');
  });

  it('uploads the source maps with the Sentry token in that one step, never publishing them', () => {
    const job = jobLines('web').join('\n');
    expect(job).toContain('npm run build:web -- --source-maps');
    expect(job.match(/secrets\.SENTRY_AUTH_TOKEN/g)).toHaveLength(1);
    // The upload step comes before anything is published, and the script deletes the maps itself.
    expect(job.indexOf('scripts/sentry-sourcemaps.sh')).toBeLessThan(job.indexOf('pages deploy'));
    const script = fs.readFileSync(path.join(__dirname, 'sentry-sourcemaps.sh'), 'utf8');
    expect(script).toContain('trap remove_maps EXIT');
    expect(script).toContain('find "$dist" -name \'*.map\'');
  });

  it('keeps the Cloudflare token out of npm ci and the build: only the steps that use it', () => {
    const job = jobLines('web').join('\n');
    const afterBuild = job.indexOf('Revisar configuración');
    // Not in the job-level env (the part before `steps:`)...
    expect(job.slice(0, job.indexOf('    steps:'))).not.toContain('CLOUDFLARE');
    // ...and every use comes after setup, before nothing that installs or builds.
    expect(job.indexOf('CLOUDFLARE_API_TOKEN')).toBeGreaterThan(afterBuild);
    const install = job.slice(job.indexOf('- run: npm ci'), job.indexOf('Source maps a Sentry'));
    expect(install).toContain('npm run build:web');
    expect(install).not.toContain('CLOUDFLARE');
    expect(job.match(/secrets\.CLOUDFLARE_API_TOKEN/g)).toHaveLength(3);
  });

  it('runs the real email-change check in the smoke, even when the Edge Function step fails', () => {
    const job = jobLines('smoke').join('\n');
    expect(job).toContain('node scripts/smoke-email-change.mjs');
    expect(job).toContain('vars.TEST_INBOX_USER');
    expect(job).toContain('secrets.TEST_INBOX_APP_PASSWORD');
    // Dev only (the job already is), and installed without running package scripts.
    expect(job).toContain('npm ci --ignore-scripts');
    const step = job.slice(job.indexOf('Cambio de mail con mails reales'));
    expect(step).toContain('success() || failure()');
  });

  it('gives the smoke the Sentry DSN to send its test event', () => {
    expect(jobLines('smoke').join('\n')).toContain('vars.EXPO_PUBLIC_SENTRY_DSN');
  });

  it('gives the web build and the smoke the PostHog key and host', () => {
    for (const job of ['web', 'smoke']) {
      const lines = jobLines(job).join('\n');
      expect(lines).toContain('vars.EXPO_PUBLIC_POSTHOG_KEY');
      expect(lines).toContain('vars.EXPO_PUBLIC_POSTHOG_HOST');
    }
  });

  it('checks the Resend key logs in before pushing Auth, and that Auth ends up with it', () => {
    // tDP5oZt8: production had a key Resend rejected and the job was green.
    const job = jobLines('auth-config').join('\n');
    const login = job.indexOf('node scripts/check-smtp-auth.mjs login');
    const push = job.indexOf('supabase config push');
    const remote = job.indexOf('node scripts/check-smtp-auth.mjs remote');
    expect(login).toBeGreaterThan(-1);
    expect(login).toBeLessThan(push);
    expect(remote).toBeGreaterThan(push);
  });

  it('checks the Google secret before pushing Auth', () => {
    const job = jobLines('auth-config').join('\n');
    const google = job.indexOf('node scripts/check-google-secret.mjs');
    expect(google).toBeGreaterThan(-1);
    expect(google).toBeLessThan(job.indexOf('supabase config push'));
    expect(job).toContain('GOOGLE_AUTH_ENABLED: ${{ vars.EXPO_PUBLIC_GOOGLE_AUTH_ENABLED }}');
  });

  it('tests the production keys for real after publishing, only on main, without gating the web', () => {
    const job = jobLines('smoke-prod').join('\n');
    expect(needsOf('smoke-prod')).toBe('[functions, web]');
    expect(job).toContain('environment: production');
    expect(job).toContain("github.ref == 'refs/heads/main'");
    expect(job).toContain('scripts/check-deploy-target.sh');
    expect(job).toContain('bash scripts/smoke-prod.sh');
    expect(job).toContain('vars.EXPO_PUBLIC_VAPID_PUBLIC_KEY');
    expect(needsOf('web')).toBe('migrate');
  });

  it('gives the dev smoke the web VAPID key to compare with the function one', () => {
    expect(jobLines('smoke').join('\n')).toContain('vars.EXPO_PUBLIC_VAPID_PUBLIC_KEY');
  });

  it('repeats the key checks every day and by hand, each one even if another fails', () => {
    const daily = fs.readFileSync(
      path.join(__dirname, '../.github/workflows/daily-keys.yml'),
      'utf8',
    );
    expect(daily).toContain('schedule:');
    expect(daily).toContain('workflow_dispatch:');
    expect(daily).toContain('environment: production');
    expect(daily).toContain('scripts/check-deploy-target.sh');
    const steps = [
      'smoke-prod.sh',
      'check-smtp-auth.mjs login',
      'check-smtp-auth.mjs remote',
      'check-google-secret.mjs',
    ];
    for (const step of steps) {
      const at = daily.indexOf(step);
      expect(at).toBeGreaterThan(-1);
      expect(daily.slice(daily.lastIndexOf('- name:', at), at)).toContain('success() || failure()');
    }
  });

  it('keeps the optional jobs independent of each other', () => {
    expect(needsOf('functions')).toBe('migrate');
    expect(needsOf('auth-config')).toBe('migrate');
  });
});
