import { defineConfig, devices } from '@playwright/test';

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './e2e/support/env';

// Not Expo's default 8081, so a dev server running alongside is never picked up by mistake.
const PORT = 8099;

export default defineConfig({
  testDir: './e2e',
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
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /responsive\.spec/ },
    // A phone (touch, mobile UA): the layout must hold without sideways scrolling.
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec/ },
  ],
  webServer: {
    command: `npx expo start --web --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: {
      CI: '1', // Expo: no interactive prompts, no file watching
      // Metro keeps every bundled page in memory; with the a11y pass over all screens it went past
      // Node's default ~2 GB heap and crashed mid-run on CI (the runners have 16 GB).
      NODE_OPTIONS: '--max-old-space-size=6144',
      EXPO_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
    },
  },
});
