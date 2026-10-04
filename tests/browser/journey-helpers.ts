import { expect, type Browser, type BrowserContext, type TestInfo } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppHarness } from './fixtures';

export async function evidence(app: AppHarness, info: TestInfo, name: string) {
  await app.page.evaluate(() => document.fonts.ready);
  await info.attach(name, {
    body: await app.page.screenshot({ animations: 'disabled', caret: 'hide', style: readFileSync(join(process.cwd(), 'tests/browser/screenshot.css'), 'utf8') }),
    contentType: 'image/png',
  });
}

export async function login(app: AppHarness) {
  const page = app.page;
  await page.getByRole('button', { name: 'Accedi', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Il mio profilo', exact: true });
  await expect(dialog).toContainText('Accedi per salvare');
  await dialog.getByRole('link', { name: 'Accedi con ChatGPT', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Il mio profilo', exact: true })).toBeVisible();
  await expect.poll(() => page.locator('.custom-map-pin').count()).toBeGreaterThan(0);
}

export async function logout(app: AppHarness) {
  await app.page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
  await app.page.getByRole('link', { name: 'Esci dal profilo', exact: true }).click();
  await expect(app.page.getByRole('button', { name: 'Accedi', exact: true })).toBeVisible();
}

export async function savedList(app: AppHarness, count: number) {
  await app.page.getByRole('button', { name: /^I miei itinerari/ }).click();
  await expect(app.page.locator('.saved-list article')).toHaveCount(count);
  if (!count) await expect(app.page.getByRole('heading', { name: 'La prossima scoperta ti aspetta' })).toBeVisible();
}

export async function questionnaire(app: AppHarness, interest: 'culture' | 'food' | 'walk', duration = 'Un paio d’ore') {
  await app.showGuide();
  await app.page.getByRole('button', { name: 'Su misura', exact: true }).click();
  await app.page.getByRole('button', { name: duration, exact: true }).click();
  await app.page.locator('.questionnaire').getByRole('button', { name: { culture: 'Arte e cultura', food: 'Sapori locali', walk: 'Vicoli e passeggiate' }[interest], exact: true }).click();
  await app.page.getByRole('button', { name: 'Essenziale · fino a €20', exact: true }).click();
  await app.page.getByRole('button', { name: 'Con calma', exact: true }).click();
  await expect(app.page.locator('.route-detail')).toBeVisible();
  const count = await app.page.locator('.stop-row').count();
  expect(count).toBeGreaterThan(0);
  await expect(app.page.locator('.custom-map-pin')).toHaveCount(count);
  return count;
}

export async function navigate(app: AppHarness, origin: string, count: number) {
  const context = app.page.context();
  await context.route('https://www.google.com/**', async route => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/maps/dir/')) return route.abort();
    await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="it"><head><title>Navigazione simulata</title><link rel="icon" href="data:,"></head><body><h1>Navigazione a piedi ricevuta</h1><p>Google Maps è simulato: nessuna richiesta esterna.</p></body></html>' });
  });
  const nextPage = context.waitForEvent('page');
  await app.page.getByRole('button', { name: 'Avvia percorso', exact: true }).click();
  const popup = await nextPage;
  try {
    await expect(popup.getByRole('heading', { name: 'Navigazione a piedi ricevuta' })).toBeVisible();
    const url = new URL(popup.url());
    expect(url.searchParams.get('travelmode')).toBe('walking');
    expect(url.searchParams.get('origin')).toBe(origin);
    expect(url.searchParams.get('destination')).toMatch(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/);
    expect(url.searchParams.get('waypoints')?.split('|') ?? []).toHaveLength(count - 1);
    return url;
  } finally { await popup.close(); }
}

export async function otherDevice(browser: Browser, source: AppHarness, info: TestInfo, name: string, sameUser = true) {
  const viewport = source.page.viewportSize()!;
  const context: BrowserContext = await browser.newContext({
    baseURL: new URL(source.page.url()).origin,
    viewport, locale: 'it-IT', timezoneId: 'Europe/Rome', colorScheme: 'light', reducedMotion: 'reduce',
    isMobile: source.isMobile, hasTouch: source.isMobile || info.project.name === 'tablet',
    serviceWorkers: 'block', recordVideo: { dir: info.outputPath(name), size: viewport },
  });
  const page = await context.newPage();
  const app = new AppHarness(page);
  app.liveBackend = true;
  if (sameUser) { app.userId = source.userId; app.user = { ...source.user }; app.authenticated = true; }
  else app.user = { displayName: 'Paolo Test', email: 'paolo@example.test' };
  await app.install();
  return {
    app,
    async close() {
      const video = page.video();
      await context.close();
      if (video) await info.attach(`${name} · video`, { path: await video.path(), contentType: 'video/webm' });
      expect(app.errors, `${name}: errori JavaScript`).toEqual([]);
      expect(app.unexpectedExternal, `${name}: richieste non simulate`).toEqual([]);
    },
  };
}
