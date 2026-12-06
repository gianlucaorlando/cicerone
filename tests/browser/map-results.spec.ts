import { test, expect } from './fixtures';
import { places } from '../../app/data';

const extras = [
  { ...places[0], id: 'test-museum', name: 'Museo della zona Test', lat: 41.935, lng: 12.4823, image: undefined },
  { ...places[7], id: 'test-food', name: 'Bottega della zona Test', lat: 41.936, lng: 12.49, image: undefined },
  { ...places[10], id: 'test-park', name: 'Giardino della zona Test', lat: 41.937, lng: 12.475, image: undefined },
];

test('l’unzoom aggiunge nuovi luoghi e conserva quelli già visibili anche con animazioni attive', async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await app.goto();
  await expect(page.locator('.custom-map-pin')).toHaveCount(12);
  const initialNames = await page.locator('.custom-map-pin').evaluateAll(pins => pins.map(pin => pin.getAttribute('title')));
  const separation = () => page.locator('.custom-map-pin').evaluateAll(pins => {
    const pair = ['Colosseo', 'Supplì Roma'].map(name => pins.find(pin => pin.getAttribute('title') === name));
    if (pair.some(pin => !pin)) return 0;
    const [first, second] = pair.map(pin => pin!.getBoundingClientRect());
    return Math.hypot(first.x - second.x, first.y - second.y);
  });
  const initialSeparation = await separation();
  for (let level = 0; level < 4; level++) {
    await page.getByRole('button', { name: 'Riduci mappa' }).click();
    await expect.poll(async () => Math.abs(await separation() - initialSeparation / 2 ** (level + 1))).toBeLessThan(2);
    await expect(page.locator('.leaflet-map-pane')).not.toHaveClass(/leaflet-zoom-anim/);
    await expect(page.locator('.custom-map-pin')).toHaveCount(15);
    await expect(page.locator('.map-results-list button')).toHaveCount(15);
    await expect(page.locator('.map-label')).toContainText('15 luoghi in questa zona');
    const names = await page.locator('.custom-map-pin').evaluateAll(pins => pins.map(pin => pin.getAttribute('title')));
    expect(names).toEqual(expect.arrayContaining(initialNames));
    if (level === 0) {
      await expect.poll(() => app.areaRequests.length).toBeGreaterThan(0);
      await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
      await expect(page.locator('.map-results-list')).toContainText('Museo della zona Test');
    }
  }
  for (const [level, count] of [15, 15, 15, 12].entries()) {
    await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
    await expect.poll(async () => Math.abs(await separation() - initialSeparation / 2 ** (3 - level))).toBeLessThan(2);
    await expect(page.locator('.leaflet-map-pane')).not.toHaveClass(/leaflet-zoom-anim/);
    await expect(page.locator('.custom-map-pin')).toHaveCount(count);
    await expect(page.locator('.map-results-list button')).toHaveCount(count);
  }
  await app.showGuide();
  await expect(page.locator('.map-results-list button')).toHaveCount(app.isMobile ? 0 : 12);
});

test('zoom e unzoom aggiornano pin, conteggio e lista seguendo l’area visibile', async ({ app, page }) => {
  await app.goto();
  const initial = await page.locator('.custom-map-pin').count();
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect.poll(() => page.locator('.custom-map-pin').count()).toBeLessThan(initial);
  const narrowed = await page.locator('.custom-map-pin').count();
  await expect(page.locator('.map-label')).toContainText(`${narrowed} ${narrowed === 1 ? 'luogo' : 'luoghi'}`);
  await expect(page.locator('.map-results-list button')).toHaveCount(narrowed);
  for (let index = 0; index < 3; index++) await page.getByRole('button', { name: 'Riduci mappa' }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(15);
  await expect(page.locator('.map-label')).toContainText('15 luoghi in questa zona');
  await app.showGuide();
  await expect(page.locator('.map-results-list button')).toHaveCount(app.isMobile ? 3 : 15);
  await page.getByRole('button', { name: 'Apri dettaglio di Museo della zona Test', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Museo della zona Test', exact: true })).toBeVisible();
});

test('doppio clic, tastiera e rotella cercano nella nuova inquadratura', async ({ app, page }) => {
  await app.goto();
  const canvas = page.locator('.map-canvas');
  const box = (await canvas.boundingBox())!;
  await canvas.dblclick({ position: { x: box.width * .85, y: box.height * .25 } });
  await expect.poll(() => app.areaRequests.length).toBe(1);
  const zoomed = app.areaRequests[0];
  await canvas.focus(); await canvas.press('-');
  await expect.poll(() => app.areaRequests.length).toBe(2);
  const keyboard = app.areaRequests[1];
  expect(keyboard[3] - keyboard[1]).toBeGreaterThan(zoomed[3] - zoomed[1]);
  await page.mouse.move(box.x + box.width * .85, box.y + box.height * .25);
  // Leaflet scales wheel deltas differently on macOS and Linux. A small input
  // keeps this search test within the supported area on both platforms.
  await page.mouse.wheel(0, 60);
  await expect.poll(() => app.areaRequests.length).toBe(3);
  const wheel = app.areaRequests[2];
  expect(wheel[3] - wheel[1]).toBeGreaterThan(keyboard[3] - keyboard[1]);
  await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
});

test('categoria e area filtrano gli stessi risultati e il dettaglio conserva il focus', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Gastronomia', exact: true }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 0 : 3);
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await page.getByRole('button', { name: 'Riduci mappa' }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(4);
  await app.showGuide();
  await expect(page.locator('.map-results-list button')).toHaveCount(app.isMobile ? 1 : 4);
  const result = page.getByRole('button', { name: 'Apri dettaglio di Bottega della zona Test', exact: true });
  await result.click();
  await expect(page.getByRole('dialog', { name: 'Bottega della zona Test', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(result).toBeFocused();
});

test('trascinare fuori zona svuota pin, proposte e lista senza mostrare risultati estranei', async ({ app, page }) => {
  await app.goto();
  const box = (await page.locator('.map-canvas').boundingBox())!;
  for (let index = 0; index < 3; index++) {
    await page.mouse.move(box.x + box.width * .8, box.y + box.height * .25);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .8, box.y + box.height * .75, { steps: 12 });
    await page.mouse.up();
  }
  await expect.poll(() => app.areaRequests.length).toBeGreaterThan(0);
  await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.custom-map-pin')).toHaveCount(0);
  await expect(page.locator('.itinerary-card')).toHaveCount(0);
  await app.showGuide();
  await expect(page.locator('.map-results-list button')).toHaveCount(0);
  await expect(page.getByText('Nessun luogo disponibile nell’area visibile. Allarga o sposta la mappa.')).toBeVisible();
});

test('una ricerca fallita mantiene i luoghi noti e permette di riprovare la stessa area', async ({ app, page }) => {
  app.failPlaces = true; await app.goto();
  await page.getByRole('button', { name: 'Riduci mappa' }).click();
  await app.showGuide();
  await expect(page.locator('.map-results')).toContainText('Non riesco a cercare altri luoghi');
  await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 0 : 12);
  app.failPlaces = false;
  await page.locator('.map-results').getByRole('button', { name: 'Riprova', exact: true }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 3 : 15);
  await expect(page.locator('.map-results-list')).toContainText('Museo della zona Test');
  await expect(page.locator('.map-results')).not.toContainText('Non riesco a cercare altri luoghi');
  expect(app.areaRequests).toHaveLength(2);
  expect(app.areaRequests[0]).toEqual(app.areaRequests[1]);
  app.failPlaces = true;
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await page.getByRole('button', { name: 'Riduci mappa' }).click();
  await expect(page.locator('.map-results')).toContainText('Non riesco a cercare altri luoghi');
  await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 3 : 15);
});

test('una risposta vecchia non sostituisce la nuova inquadratura dopo uno zoom rapido', async ({ app, page }) => {
  let received!: () => void, release!: () => void, completed!: () => void;
  const firstReceived = new Promise<void>(resolve => { received = resolve; });
  const firstReleased = new Promise<void>(resolve => { release = resolve; });
  const firstCompleted = new Promise<void>(resolve => { completed = resolve; });
  let requests = 0;
  await page.route('**/api/places**', async route => {
    if (++requests === 1) {
      received(); await firstReleased;
      try { await route.fulfill({ json: { places: [], available: true } }); }
      catch { /* An aborted browser request may already be disposed. */ }
      finally { completed(); }
    } else await route.fulfill({ json: { places: [...places, ...extras], available: true } });
  });
  await app.goto();
  try {
    await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
    await firstReceived;
    await page.getByRole('button', { name: 'Riduci mappa' }).click();
    await page.getByRole('button', { name: 'Riduci mappa' }).click();
    await expect(page.locator('.custom-map-pin')).toHaveCount(15);
    release(); await firstCompleted;
    await expect(page.locator('.custom-map-pin')).toHaveCount(15);
    await expect(page.locator('.map-label')).toContainText('15 luoghi in questa zona');
  } finally { release(); }
});

test('lo zoom su un itinerario conserva tutte le tappe e non ricalcola l’inquadratura', async ({ app, page }) => {
  app.authenticated = true; await app.goto(); await app.openRoute();
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  const marker = page.locator('.custom-map-pin[title="Colosseo"]');
  const before = (await marker.boundingBox())!;
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect.poll(async () => Math.abs((await marker.boundingBox())!.x - before.x)).toBeGreaterThan(5);
  await page.getByRole('button', { name: 'Ingrandisci mappa' }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(5);
  await expect(page.locator('.stop-row')).toHaveCount(5);
  expect(app.areaRequests).toHaveLength(0);
  await app.showGuide();
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('status')).toContainText('Itinerario salvato');
  expect(app.saved[0].places.map(p => p.id)).toEqual(['colosseum', 'forum', 'campidoglio', 'pantheon', 'navona']);
});
