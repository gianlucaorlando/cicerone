import { test, expect } from './fixtures';

test('screenshot · ingresso e mappa centrale', async ({ app }) => {
  await app.goto(); await app.snapshot('01-ingresso.png');
});
test('screenshot · zoom aperto, risultati geografici e lista', async ({ app, page }) => {
  await app.goto();
  await page.getByRole('button', { name: 'Riduci mappa' }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(15);
  await expect.poll(() => app.areaRequests.length).toBeGreaterThan(0);
  await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.map-results .suggestion-count')).toHaveText('15 risultati');
  await app.showGuide();
  await expect(page.locator('.map-results .suggestion-count')).toHaveText(app.isMobile ? '3 risultati' : '15 risultati');
  await page.locator('.map-results').evaluate(element => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(page.getByRole('heading', { name: 'Luoghi sulla mappa', exact: true })).toBeVisible();
  await app.snapshot('07-risultati-mappa.png');
});
test('screenshot · assistente e questionario', async ({ app, page }) => {
  await app.goto(); await app.showGuide();
  await page.getByRole('button', { name: 'Su misura', exact: true }).click();
  await expect(page.locator('.questionnaire h3')).toHaveText('Quanto tempo hai per esplorare?');
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.concierge').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await expect(page.getByRole('button', { name: 'Un paio d’ore', exact: true })).toBeVisible();
  await app.snapshot('02-questionario.png');
});
test('screenshot · itinerario e tracciato pedonale', async ({ app, page }) => {
  await app.goto(); await app.openRoute();
  if (app.isMobile) await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  else {
    await page.evaluate(() => document.fonts.ready);
    await page.locator('.route-detail').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }
  await expect(page.locator('.map-route-card')).toContainText('Percorso pedonale');
  await app.snapshot('03-itinerario.png');
});
test('screenshot · dettaglio tappa', async ({ app, page }) => {
  await app.goto(); await app.openRoute();
  await page.locator('.stop-row').filter({ hasText: 'Colosseo' }).click();
  await expect(page.getByRole('dialog', { name: 'Colosseo', exact: true })).toContainText('Le recensioni integrate non sono disponibili');
  await app.snapshot('04-dettaglio-tappa.png');
});
test('screenshot · profilo utente', async ({ app, page }) => {
  app.authenticated = true; await app.goto();
  await page.getByRole('button', { name: 'Il mio profilo', exact: true }).click();
  await expect(page.getByLabel('Come ti chiami?')).toHaveValue('Giulia Test');
  await app.snapshot('05-profilo.png');
});
test('screenshot · percorsi pianificati salvati', async ({ app, page }) => {
  app.authenticated = true;
  const { itineraries, romeCenter } = await import('../../app/data');
  app.saved = [{ ...itineraries[0], date: '2026-10-09', start: romeCenter }];
  await app.goto();
  await page.getByRole('button', { name: /^I miei itinerari/ }).click();
  await expect(page.locator('.saved-list article')).toHaveCount(1);
  await app.snapshot('06-salvati.png');
});
