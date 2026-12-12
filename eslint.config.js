// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: [
      'dist/*',
      'dist-e2e/*',
      '.expo/*',
      'wip/*',
      'coverage/*',
      'playwright-report/*',
      'test-results/*',
    ],
  },
]);
