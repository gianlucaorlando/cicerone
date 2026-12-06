import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';
import { places } from '../../app/data';

test('il loader rimane visibile sulla mappa e nella lista fino all’arrivo dei risultati', async ({ app, page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await app.goto();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/places**', async route => {
    await pending;
    await route.fulfill({ json: { places, available: true } });
  });
  try {
    await page.getByRole('button', { name: 'Riduci mappa', exact: true }).click();
    await expect(page.locator('.map-label')).toHaveText('Caricamento risultati…');
    await expect(page.getByRole('status')).toHaveText('Caricamento dei risultati della mappa.');
    await expect(page.locator('.map-label .spin')).toBeVisible();
    await expect.poll(() => page.locator('.custom-map-pin').count()).toBeGreaterThan(0);
    await app.showGuide();
    await page.locator('.results-loading').scrollIntoViewIfNeeded();
    await expect(page.locator('.results-loading')).toBeVisible();
    await expect(page.locator('.map-results')).toHaveAttribute('aria-busy', 'true');
    await page.screenshot({ path: info.outputPath('map-results-loading.png'), animations: 'disabled' });
    expect((await new AxeBuilder({ page }).include('.map-pane').include('.map-results').analyze()).violations).toEqual([]);
    release();
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.map-label')).toContainText('luoghi in questa zona');
    await expect(page.locator('.results-loading')).toHaveCount(0);
    await expect(page.getByRole('status')).toHaveCount(0);
  } finally { release(); }
});

test('il loader termina quando la ricerca fallisce e ricompare durante la riprova', async ({ app, page }) => {
  await app.goto();
  let finish: ((available: boolean) => void) | undefined;
  let requests = 0;
  await page.route('**/api/places**', async route => {
    requests++;
    const available = await new Promise<boolean>(resolve => { finish = resolve; });
    await route.fulfill({ json: { places: available ? places : [], available } });
  });
  try {
    await page.getByRole('button', { name: 'Riduci mappa', exact: true }).click();
    await expect.poll(() => requests).toBe(1);
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'true');
    finish!(false);
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.results-loading')).toHaveCount(0);
    await app.showGuide();
    await page.locator('.map-results').scrollIntoViewIfNeeded();
    await expect(page.locator('.map-results')).toContainText('Non riesco a cercare altri luoghi');
    await page.locator('.map-results').getByRole('button', { name: 'Riprova', exact: true }).click();
    await expect.poll(() => requests).toBe(2);
    await expect(page.locator('.results-loading')).toBeVisible();
    await expect(page.locator('.map-label')).toHaveText('Caricamento risultati…');
    finish!(true);
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.results-loading')).toHaveCount(0);
    await expect(page.locator('.map-results')).not.toContainText('Non riesco a cercare altri luoghi');
  } finally { finish?.(true); }
});

test('il loader segnala anche il caricamento di una nuova città', async ({ app, page }) => {
  await app.goto();
  await app.showGuide();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/city**', async route => {
    await pending;
    await route.fulfill({ json: { city: 'Firenze', center: [43.77, 11.25],
      places: [{ ...places[0], id: 'firenze-duomo', name: 'Duomo di Firenze', lat: 43.773, lng: 11.256, image: undefined }], itineraries: [] } });
  });
  try {
    await page.getByRole('button', { name: 'Roma', exact: true }).click();
    await page.getByLabel('Città', { exact: true }).fill('Firenze');
    await page.getByRole('button', { name: 'Cerca', exact: true }).click();
    await expect(page.locator('.map-label')).toHaveText('Caricamento risultati…');
    await expect(page.locator('.map-results')).toHaveAttribute('aria-busy', 'true');
    release();
    await expect(page.getByRole('button', { name: 'Firenze', exact: true })).toBeVisible();
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.results-loading')).toHaveCount(0);
  } finally { release(); }
});
