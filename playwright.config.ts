import { defineConfig } from '@playwright/test';

/**
 * The **End-to-end tests** (`npm run e2e`), which drive the built app through
 * Playwright's `_electron`; no browser is downloaded. One spec at a time, each
 * in its own **Spec sandbox**: the app has one window, one **Shell port** and
 * a single-instance lock, so nothing runs in parallel. A failure is not
 * retried; its trace is kept under `tmp/e2e/` (gitignored) by the `appTest`
 * fixture, which records the Electron window's context itself.
 */
export default defineConfig({
  testDir: 'e2e/specs',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/globalSetup.ts',
  outputDir: 'tmp/e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
});
