import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

process.env.CICERONE_RENDER_TEST_DB ||= resolve('.sites-runtime', `render-test-${Date.now()}`, 'cicerone.sqlite');

export default defineConfig({
  testDir: './tests/render',
  workers: 1,
  fullyParallel: false,
  outputDir: 'test-results-render',
  reporter: [['list']],
  globalTeardown: './tests/render/teardown.ts',
  use: { baseURL: 'http://127.0.0.1:5181', browserName: 'chromium', viewport: { width: 390, height: 844 } },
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
