import { defineConfig } from '@playwright/test';
import './scripts/test-run-path.mjs';

export default defineConfig({
  testDir: './tests',
  testIgnore: '**/render/**',
  testMatch: /.*\.spec\.ts/,
  globalTeardown: './tests/global-teardown.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  updateSnapshots: 'none',
  workers: 3,
  timeout: 30_000,
  expect: {
    timeout: 7_000,
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.002, threshold: 0.2 },
  },
  reporter: [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:5180',
    locale: 'it-IT', timezoneId: 'Europe/Rome',
    browserName: 'chromium', colorScheme: 'light', reducedMotion: 'reduce',
    actionTimeout: 7_000,
    trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'node scripts/test-server.mjs',
    url: 'http://127.0.0.1:5180/api/session',
    timeout: 180_000,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop', testIgnore: ['**/api/**', '**/render/**'], use: { viewport: { width: 1366, height: 900 } } },
    { name: 'tablet', testIgnore: ['**/api/**', '**/render/**'], use: { viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'mobile', testIgnore: ['**/api/**', '**/render/**'], use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'api', testMatch: '**/api/**/*.spec.ts' },
  ],
});
