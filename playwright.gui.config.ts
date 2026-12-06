import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  testDir: './tests/browser',
  globalTimeout: 10 * 60_000,
  outputDir: 'test-results-gui',
  reporter: [['list'], ['html', { outputFolder: 'playwright-report-gui', open: 'never' }], ['json', { outputFile: 'test-results-gui/results.json' }]],
  projects: base.projects?.filter(project => project.name !== 'api').map(project => ({ ...project, testIgnore: '**/visual.spec.ts' })),
});
