import { defineConfig, devices } from '@playwright/test';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './e2e/support/env';

// Not Expo's default 8081, so a dev server running alongside is never picked up by mistake.
const PORT = 8099;
// Its own folder, so it never mixes with a `build:web` meant for deploying.
const E2E_DIST = 'dist-e2e';

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  // One flow with shared state (teacher and student act in order): no parallelism.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: /(responsive|pull-to-refresh)\.spec/,
    },
    // A phone (touch, mobile UA): the layout must hold without sideways scrolling.
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /(responsive|pull-to-refresh)\.spec/,
    },
  ],
  webServer: {
    // The static export served like Cloudflare Pages (what we deploy), not `expo start`: Metro
    // kept every bundled page in memory and crashed mid-run on CI even with a 6 GB heap.
    command: `npx expo export --platform web --output-dir ${E2E_DIST} && node scripts/serve-dist.mjs ${E2E_DIST} ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      CI: '1', // Expo: no interactive prompts
      EXPO_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
      // A made-up public VAPID key (65 bytes): enough for Ajustes to offer the push switch.
      EXPO_PUBLIC_VAPID_PUBLIC_KEY:
        'BAcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc',
    },
  },
});
