import { test, expect } from './fixtures';
import { places, type CityContext } from '../../app/data';

function destination(city: string, center: [number, number]): CityContext {
  const stops = places.slice(0, 2).map((place, index) => ({ id: `${city}-${index}`, name: `${city}, tappa ${index + 1}`, lat: center[0] + index * .001, lng: center[1], kind: place.kind, description: `Una tappa a ${city}.`, address: city, minutes: place.minutes }));
  return { city, center, places: stops, itineraries: [{ id: `${city}-cultura`, title: `${city}, tra arte e storia`, subtitle: 'Una passeggiata in città.', category: 'culture', image: '', places: stops, city, duration: 90, budget: 'Da verificare' }] };
}
const torino = destination('Torino', [45.07, 7.69]);

for (const city of [torino, destination('Paris', [48.85, 2.35]), destination('Kyoto', [35.01, 135.77])]) {
  test(`la richiesta in chat sposta la mappa e crea un percorso a ${city.city}`, async ({ app, page }, info) => {
    app.authenticated = true; app.ai = true;
    app.chatReplies = [{ message: `Esploriamo ${city.city}.`, placeIds: city.places.map(place => place.id), destination: city }, { message: 'Possiamo fare una pausa lungo il percorso.', placeIds: [] }];
    await app.goto(); await app.showGuide();
    await page.getByLabel('Messaggio per Cicerone').fill(`Vorrei visitare ${city.city}`);
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.route-detail h2')).toHaveText(`${city.city}, su misura per te`);
    await expect(page.locator('.destination')).toHaveText(city.city);
    await expect(page.locator('.location-caption')).toContainText(`Partenza dal centro di ${city.city}`);
    await expect(page.locator('.chat-history')).toContainText(`Vorrei visitare ${city.city}`);
    await expect(page.locator('.custom-map-pin')).toHaveCount(2);
    await expect(page.locator('.custom-map-pin[title="Colosseo"]')).toHaveCount(0);
    await expect(page.locator('.stop-row')).toHaveCount(2);
    await page.locator('.route-actions').getByRole('button', { name: 'Salva itinerario', exact: true }).click();
    await expect.poll(() => app.saved.length).toBe(1);
    expect(app.saved[0]).toMatchObject({ city: city.city, start: city.center, image: '', places: city.places });
    await page.getByLabel('Messaggio per Cicerone').fill('E una pausa?');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.chat-history')).toContainText('Possiamo fare una pausa');
    expect(app.chatRequests[1]).toMatchObject({ city: city.city, origin: city.center, places: city.places });
    if (city.city === 'Kyoto') await page.screenshot({ path: info.outputPath('chat-city.png') });
  });
}

test('cambia città anche quando la chat fa una domanda senza proporre tappe', async ({ app, page }) => {
  app.authenticated = true; app.ai = true;
  app.chatReplies = [{ message: 'Siamo a Torino. Quanto tempo hai?', placeIds: [], destination: torino }];
  await app.goto(); await app.showGuide();
  await page.getByLabel('Messaggio per Cicerone').fill('Torino');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await expect(page.locator('.intro h1')).toContainText('Torino');
  await expect(page.locator('.chat-history')).toContainText('Quanto tempo hai?');
  await expect(page.locator('.route-detail')).toHaveCount(0);
  await page.getByRole('button', { name: 'Espandi mappa', exact: true }).click();
  await expect(page.locator('.custom-map-pin')).toHaveCount(2);
  await expect(page.locator('.map-label')).toHaveText('2 luoghi in questa zona');
});

test('una destinazione non trovata conserva la città e il messaggio da riprovare', async ({ app, page }) => {
  app.authenticated = true; app.ai = true;
  await app.goto(); await app.showGuide();
  await page.route('**/api/chat', route => route.fulfill({ status: 404, json: { error: 'Non ho trovato questa città. Prova un altro nome.' } }));
  await page.getByLabel('Messaggio per Cicerone').fill('Vorrei visitare Inesistente');
  await page.getByRole('button', { name: 'Invia messaggio' }).click();
  await expect(page.getByRole('status')).toContainText('Non ho trovato questa città');
  await expect(page.locator('.destination')).toHaveText('Roma');
  await expect(page.getByLabel('Messaggio per Cicerone')).toHaveValue('Vorrei visitare Inesistente');
});

test('una risposta chat tardiva non sostituisce una città scelta nel frattempo', async ({ app, page }) => {
  app.authenticated = true; app.ai = true;
  await app.goto(); await app.showGuide();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/chat', async route => {
    await pending;
    await route.fulfill({ json: { message: 'Esploriamo Torino.', placeIds: [], destination: torino } });
  });
  try {
    await page.getByLabel('Messaggio per Cicerone').fill('Vorrei visitare Torino');
    await page.getByRole('button', { name: 'Invia messaggio' }).click();
    await expect(page.locator('.map-label')).toHaveText('Caricamento risultati…');
    await page.getByRole('button', { name: 'Roma', exact: true }).click();
    await page.getByLabel('Città', { exact: true }).fill('Firenze');
    await page.getByRole('button', { name: 'Cerca', exact: true }).click();
    await expect(page.locator('.destination')).toHaveText('Firenze');
    release();
    await expect(page.locator('.map-label')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.destination')).toHaveText('Firenze');
    await expect(page.locator('.chat-history')).toHaveCount(0);
  } finally { release(); }
});
