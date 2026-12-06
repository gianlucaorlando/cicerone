import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

process.env.CICERONE_RENDER_TEST_DB ||= resolve('.sites-runtime', `render-test-${Date.now()}`, 'cicerone.sqlite');

export default defineConfig({
  testDir: './tests/render',
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  globalTimeout: 10 * 60_000,
  timeout: 60_000,
  outputDir: 'test-results-render',
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-render', open: 'never' }], ['json', { outputFile: 'test-results-render/results.json' }]],
  globalTeardown: './tests/render/teardown.ts',
  use: { baseURL: 'http://127.0.0.1:5181', browserName: 'chromium', viewport: { width: 390, height: 844 },
    locale: 'it-IT', timezoneId: 'Europe/Rome', reducedMotion: 'reduce', colorScheme: 'light', serviceWorkers: 'block',
    trace: 'retain-on-failure', video: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run start:render',
    url: 'http://127.0.0.1:5181/api/health',
    reuseExistingServer: false,
    timeout: 60_000,
    env: { PORT: '5181', SQLITE_PATH: process.env.CICERONE_RENDER_TEST_DB, APP_ORIGIN: 'http://127.0.0.1:5181',
      OPENAI_API_KEY: '', TRIPADVISOR_API_KEY: '', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '',
      APPLE_CLIENT_ID: '', APPLE_TEAM_ID: '', APPLE_KEY_ID: '', APPLE_PRIVATE_KEY: '',
      FACEBOOK_CLIENT_ID: '', FACEBOOK_CLIENT_SECRET: '', INSTAGRAM_CLIENT_ID: '', INSTAGRAM_CLIENT_SECRET: '', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
