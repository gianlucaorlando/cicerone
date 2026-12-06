import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

test('la mappa occupa il workspace e il sito non sborda', async ({ app, page }) => {
  await app.goto();
  const layout = await page.evaluate(() => {
    const map = document.querySelector('.map-pane')!.getBoundingClientRect();
    const workspace = document.querySelector('.workspace')!.getBoundingClientRect();
    return { mapWidth: map.width, workspaceWidth: workspace.width, mapHeight: map.height, workspaceHeight: workspace.height, overflow: document.documentElement.scrollWidth > innerWidth };
  });
  expect(layout.overflow).toBe(false);
  expect(layout.mapWidth).toBeCloseTo(layout.workspaceWidth, 0);
  expect(layout.mapHeight).toBeCloseTo(layout.workspaceHeight, 0);
  if (app.isMobile) await expect(page.getByRole('button', { name: 'Crea il mio itinerario' })).toBeVisible();
  else expect((await page.locator('.explore-pane').boundingBox())!.width).toBeLessThan(layout.mapWidth * 0.5);
});

test('senza geolocalizzazione parte da Roma e propone tre categorie', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await expect(page.getByText('Partenza dal centro di Roma', { exact: true })).toBeVisible();
  await expect(page.locator('.itinerary-card')).toHaveCount(3);
  await page.getByRole('button', { name: 'Gastronomia', exact: true }).click();
  await expect(page.locator('.itinerary-card')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Scopri Roma, un morso alla volta' })).toBeVisible();
});

test('espande la mappa, cambia zoom e riapre la guida', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await expect(page.locator('.explore-pane')).not.toBeVisible();
  const marker = page.locator('.custom-map-pin[title="Piazza del Campidoglio"]');
  const before = (await marker.boundingBox())!;
  await page.getByRole('button', { name: 'Ingrandisci mappa', exact: true }).click();
  await expect.poll(async () => (await marker.boundingBox())!.x).not.toBe(before.x);
  await expect(page.locator('.map-canvas')).not.toHaveClass(/leaflet-zoom-anim/);
  await page.getByRole('button', { name: 'Riduci mappa', exact: true }).click();
  await expect(page.locator('.map-canvas')).not.toHaveClass(/leaflet-zoom-anim/);
  await expect.poll(async () => Math.abs((await marker.boundingBox())!.x - before.x)).toBeLessThan(2);
  await expect.poll(async () => Math.abs((await marker.boundingBox())!.y - before.y)).toBeLessThan(2);
  await page.getByRole('button', { name: 'Apri itinerari e assistente', exact: true }).click();
  await expect(page.locator('.explore-pane')).toBeVisible();
});

test('usa una posizione autorizzata senza spostarla al centro', async ({ app, page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 41.9, longitude: 12.49 });
  await app.goto(); await app.showGuide();
  await expect(page.getByText('Partenza dalla tua posizione', { exact: true })).toBeVisible();
  await app.openRoute();
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('dialog', { name: 'Il mio profilo' })).toBeVisible();
});

test('il riepilogo mobile, i controlli e i pin del percorso restano separati', async ({ app, page }) => {
  await app.goto(); await app.openRoute();
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await expect(page.locator('.map-route-card')).toBeVisible();
  await expect(page.locator('.map-canvas')).not.toHaveClass(/leaflet-zoom-anim/);
  const overlaps = await page.evaluate(() => {
    const intersects = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
    const card = document.querySelector('.map-route-card')!.getBoundingClientRect();
    const toggle = document.querySelector('.mobile-map-toggle')!.getBoundingClientRect();
    const dock = document.querySelector('.mobile-map-dock');
    const map = document.querySelector('.map-canvas')!.getBoundingClientRect();
    const controls = [...document.querySelectorAll('.map-label,.map-legend,.map-buttons')].map(el => el.getBoundingClientRect());
    const pins = [...document.querySelectorAll('.custom-map-pin')].map(p => p.getBoundingClientRect());
    return { control: intersects(card, toggle), dock: dock ? intersects(dock.getBoundingClientRect(), toggle) : false, pins: pins.filter(p => intersects(card, p) || controls.some(c => intersects(c, p)) || p.top < map.top || p.bottom > map.bottom || p.left < map.left || p.right > map.right).length };
  });
  expect(overlaps).toEqual({ control: false, dock: false, pins: 0 });
});

test('il questionario crea una passeggiata gastronomica con budget e ritmo', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Su misura', exact: true }).click();
  await page.getByRole('button', { name: 'Un paio d’ore', exact: true }).click();
  await page.locator('.questionnaire').getByRole('button', { name: 'Sapori locali', exact: true }).click();
  await page.getByRole('button', { name: 'Essenziale · fino a €20', exact: true }).click();
  await page.getByRole('button', { name: 'Con calma', exact: true }).click();
  await expect(page.locator('.route-detail h2')).toHaveText('Roma, al tuo ritmo');
  await expect(page.locator('.route-stats')).toContainText('€10–20, stima');
  await expect(page.locator('.detail-subtitle')).toContainText('senza fretta');
  const count = await page.locator('.stop-row').count();
  expect(count).toBeGreaterThan(0);
  await expect(page.locator('.custom-map-pin')).toHaveCount(count);
});

test('un pin personalizzato apre il dettaglio e il fallback Tripadvisor', async ({ app, page }) => {
  await app.goto();
  if (!app.isMobile) await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  const marker = page.locator('.custom-map-pin[title="Colosseo"]');
  await expect(marker.locator('svg')).toHaveCount(1);
  for (const activation of ['click', 'Enter', 'Space']) {
    await test.step(`Pin attivato con ${activation}`, async () => {
      if (activation === 'click') await marker.click();
      else { await marker.focus(); await marker.press(activation); }
      const dialog = page.getByRole('dialog', { name: 'Colosseo', exact: true });
      await expect(dialog.getByRole('heading', { name: 'Colosseo', exact: true })).toBeVisible();
      const box = (await dialog.boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);
      await expect(dialog.getByRole('link', { name: 'Cerca su Tripadvisor' })).toHaveAttribute('href', /tripadvisor\.it\/Search\?q=Colosseo/);
      await expect(dialog).toContainText('Le recensioni integrate non sono disponibili');
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(marker).toBeFocused();
    });
  }
});

test('mostra le recensioni disponibili con autore e collegamento', async ({ app, page }) => {
  app.integratedReviews = true; await app.goto(); await app.openRoute();
  await page.locator('.stop-row').filter({ hasText: 'Colosseo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Colosseo', exact: true });
  await expect(dialog).toContainText('Una visita indimenticabile');
  await expect(dialog).toContainText('Visitatore Test');
  await expect(dialog.getByRole('link', { name: 'Leggi su Tripadvisor' })).toHaveAttribute('href', /tripadvisor\.it/);
});

test('pianifica, salva, riapre e rimuove un percorso', async ({ app, page }) => {
  app.authenticated = true; await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
  await page.getByLabel('Quando vuoi partire?').fill('2026-10-09');
  await app.openRoute();
  await expect(page.locator('.planned-date')).toContainText('9 ottobre 2026');
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('status')).toContainText('Itinerario salvato');
  expect(app.saved[0]).toMatchObject({ date: '2026-10-09', city: 'Roma', start: [41.8955, 12.4823] });
  await page.getByRole('button', { name: /^I miei itinerari/ }).click();
  await expect(page.locator('.saved-list article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Apri percorso', exact: true }).click();
  await expect(page.locator('.planned-date')).toContainText('9 ottobre 2026');
  await page.getByRole('button', { name: /^I miei itinerari/ }).click();
  await page.getByRole('button', { name: 'Rimuovi La grande bellezza di Roma', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'La prossima scoperta ti aspetta' })).toBeVisible();
});

test('un salvataggio fallito conserva il percorso e permette di riprovare', async ({ app, page }) => {
  app.authenticated = true; app.failSave = true; await app.goto(); await app.openRoute();
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('status')).toContainText('Salvataggio non riuscito');
  await expect(page.locator('.route-detail h2')).toHaveText('La grande bellezza di Roma');
  expect(app.saved).toHaveLength(0);
  app.failSave = false;
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('status')).toContainText('Itinerario salvato');
});

test('senza data non salva una pianificazione e il profilo è modificabile', async ({ app, page }) => {
  app.authenticated = true; await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Pianifica un viaggio', exact: true }).click();
  await app.openRoute();
  await page.getByRole('button', { name: 'Salva itinerario', exact: true }).last().click();
  await expect(page.getByRole('status')).toContainText('Scegli la data');
  expect(app.saved).toHaveLength(0);
  await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
  await page.getByLabel('Come ti chiami?').fill('Nicolò Test');
  await page.getByLabel('Il tuo interesse preferito').selectOption('food');
  await page.getByRole('button', { name: 'Salva profilo', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Profilo aggiornato');
  expect(app.profile).toEqual({ name: 'Nicolò Test', interest: 'food' });
});

test('ricerca un’altra città e mantiene il catalogo in caso di errore', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Roma', exact: true }).click();
  await page.getByRole('textbox', { name: 'Città', exact: true }).fill('Firenze');
  await page.getByRole('button', { name: 'Cerca', exact: true }).click();
  await expect(page.locator('.intro h1')).toContainText('Firenze');
  await expect(page.locator('.custom-map-pin')).toHaveCount(app.isMobile ? 0 : 3);
  app.failCity = true;
  await page.getByRole('button', { name: 'Firenze', exact: true }).click();
  await page.getByRole('textbox', { name: 'Città', exact: true }).fill('Inesistente');
  await page.getByRole('button', { name: 'Cerca', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Non ho trovato questa città');
  await expect(page.locator('.intro h1')).toContainText('Firenze');
});

test('la chat guidata spiega l’assenza AI; la chat attiva crea tappe', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('textbox', { name: 'Messaggio per Cicerone' }).fill('Vorrei una passeggiata breve');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await expect(page.locator('.chat-history')).toContainText('La conversazione AI non è ancora attiva');
  await expect(page.locator('.questionnaire h3')).toHaveText('Quanto tempo hai per esplorare?');
  app.authenticated = true; app.ai = true;
  await app.goto(); await app.showGuide();
  await page.getByRole('textbox', { name: 'Messaggio per Cicerone' }).fill('Vorrei una passeggiata breve');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await expect(page.locator('.route-detail h2')).toHaveText('Roma, su misura per te');
  await expect(page.locator('.stop-row')).toHaveCount(2);
});

test('un guasto AI conserva il messaggio e il routing ha un fallback dichiarato', async ({ app, page }) => {
  app.authenticated = true; app.ai = true; app.failChat = true; app.failWalking = true;
  await app.goto(); await app.showGuide();
  const input = page.getByRole('textbox', { name: 'Messaggio per Cicerone' });
  await input.fill('Una passeggiata tra i monumenti');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await expect(page.getByRole('status')).toContainText('L’assistente AI non risponde');
  await expect(input).toHaveValue('Una passeggiata tra i monumenti');
  await app.openRoute();
  if (app.isMobile) await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await expect(page.locator('.map-route-card')).toContainText('Collegamento indicativo tra tappe');
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveAttribute('stroke-dasharray', '7 8');
});

test('apre una navigazione a piedi con partenza e tutte le tappe', async ({ app, page }) => {
  await app.goto(); await app.openRoute();
  await page.evaluate(() => { window.open = (url?: string | URL) => { document.body.dataset.navigationUrl = String(url); return null; }; });
  await page.getByRole('button', { name: 'Avvia percorso', exact: true }).click();
  const url = new URL((await page.locator('body').getAttribute('data-navigation-url'))!);
  expect(url.origin).toBe('https://www.google.com');
  expect(url.searchParams.get('travelmode')).toBe('walking');
  expect(url.searchParams.get('origin')).toBe('41.8955,12.4823');
  expect(url.searchParams.get('waypoints')?.split('|')).toHaveLength(4);
});

test('accessibilità WCAG AA nelle schermate principali', async ({ app, page }) => {
  await app.goto();
  for (const state of ['iniziale', 'guida', 'profilo', 'itinerario', 'dettaglio']) {
    if (state === 'guida') await app.showGuide();
    if (state === 'profilo') await page.getByRole('button', { name: 'Accedi', exact: true }).click();
    if (state === 'itinerario') { await page.getByRole('button', { name: 'Chiudi', exact: true }).click(); await app.openRoute(); }
    if (state === 'dettaglio') { await page.locator('.stop-row').filter({ hasText: 'Colosseo' }).click(); }
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(result.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary })) })), state).toEqual([]);
  }
});
