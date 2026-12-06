import { test, expect } from './fixtures';
import { places } from '../../app/data';

test('la lista esclude i luoghi coperti dal pannello e quelli usciti dall’inquadratura dopo lo zoom', async ({ app, page }) => {
  await app.goto();
  await app.showGuide();
  let discovered: typeof places = [];
  let requests = 0;
  await page.route('**/api/places**', async route => {
    requests++;
    if (!discovered.length) {
      const [south, west, north, east] = new URL(route.request().url()).searchParams.get('bbox')!.split(',').map(Number);
      discovered = [
        { ...places[0], id: 'covered', name: 'Luogo coperto dal pannello', lat: south + (north - south) * .15, lng: west + (east - west) * .2 },
        { ...places[0], id: 'visible', name: 'Luogo nella mappa visibile', lat: south + (north - south) * .85, lng: west + (east - west) * .8 },
      ];
    }
    await route.fulfill({ json: { places: [...places, ...discovered], available: true } });
  });
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect(page.getByRole('button', { name: 'Apri dettaglio di Luogo nella mappa visibile', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apri dettaglio di Luogo coperto dal pannello', exact: true })).toHaveCount(0);
  await expect(page.locator('.custom-map-pin[title="Luogo coperto dal pannello"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect.poll(() => requests).toBe(2);
  await expect(page.getByRole('button', { name: 'Apri dettaglio di Luogo nella mappa visibile', exact: true })).toHaveCount(0);
  await expect(page.locator('.custom-map-pin[title="Luogo nella mappa visibile"]')).toHaveCount(0);
  const count = await page.locator('.map-results-list button').count();
  await expect(page.locator('.map-label')).toContainText(`${count} ${count === 1 ? 'luogo' : 'luoghi'} in questa zona`);
});

test('aprire o chiudere il pannello aggiorna la lista senza cambiare lo zoom', async ({ app, page }) => {
  await app.goto();
  await app.showGuide();
  let received = false;
  await page.route('**/api/places**', async route => {
    const [south, west, north, east] = new URL(route.request().url()).searchParams.get('bbox')!.split(',').map(Number);
    const covered = { ...places[0], id: 'panel-place', name: 'Luogo dietro la guida', lat: south + (north - south) * .5, lng: west + (east - west) * .2 };
    await route.fulfill({ json: { places: [covered], available: true } });
    received = true;
  });
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect.poll(() => received).toBe(true);
  await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByRole('button', { name: 'Apri dettaglio di Luogo dietro la guida', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await expect(page.locator('.custom-map-pin[title="Luogo dietro la guida"]')).toHaveCount(1);
  await app.showGuide();
  await expect(page.getByRole('button', { name: 'Apri dettaglio di Luogo dietro la guida', exact: true })).toHaveCount(0);
});
