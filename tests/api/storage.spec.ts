import { test, expect, type APIRequestContext } from '@playwright/test';
import { itineraries, romeCenter } from '../../app/data';

const identity = (user: string) => ({ 'oai-authenticated-user-id': `suite-${user}`, 'oai-authenticated-user-email': `${user}@example.test` });
const route = (id: string) => ({ ...itineraries[0], id, date: '2026-10-09', start: romeCenter });
async function saved(request: APIRequestContext, user: string) {
  const response = await request.get('/api/itineraries', { headers: identity(user) });
  expect(response.status()).toBe(200);
  return (await response.json()).itineraries as ReturnType<typeof route>[];
}

test('le API protette rifiutano richieste anonime', async ({ request }) => {
  expect((await request.get('/api/itineraries')).status()).toBe(401);
  expect((await request.post('/api/itineraries', { data: route('anonymous') })).status()).toBe(401);
  expect((await request.delete('/api/itineraries?id=anonymous')).status()).toBe(401);
  expect((await request.post('/api/profile', { data: { name: 'Test', interest: 'food' } })).status()).toBe(401);
});

test('la ricerca per area rifiuta bounding box non valide o troppo ampie', async ({ request }) => {
  expect((await request.get('/api/places')).status()).toBe(400);
  expect((await request.get('/api/places?bbox=42,12,41,13')).status()).toBe(400);
  expect((await request.get('/api/places?bbox=0,0,1,1')).status()).toBe(422);
});

test('creazione, aggiornamento, lettura ed eliminazione sono persistenti in D1', async ({ request }) => {
  const headers = identity('crud');
  expect((await request.post('/api/itineraries', { headers, data: route('crud-route') })).status()).toBe(200);
  expect(await saved(request, 'crud')).toEqual([route('crud-route')]);
  const updated = { ...route('crud-route'), title: 'Percorso aggiornato', date: '2026-10-10' };
  expect((await request.post('/api/itineraries', { headers, data: updated })).status()).toBe(200);
  expect(await saved(request, 'crud')).toEqual([updated]);
  expect((await request.delete('/api/itineraries?id=crud-route', { headers })).status()).toBe(200);
  expect(await saved(request, 'crud')).toEqual([]);
});

test('due utenti con lo stesso ID percorso non leggono o cancellano dati altrui', async ({ request }) => {
  for (const user of ['alice', 'bob']) {
    const response = await request.post('/api/itineraries', { headers: identity(user), data: { ...route('shared-id'), title: user } });
    expect(response.status()).toBe(200);
  }
  expect((await saved(request, 'alice')).map(r => r.title)).toEqual(['alice']);
  expect((await saved(request, 'bob')).map(r => r.title)).toEqual(['bob']);
  await request.delete('/api/itineraries?id=shared-id', { headers: identity('alice') });
  expect(await saved(request, 'alice')).toEqual([]);
  expect((await saved(request, 'bob')).map(r => r.title)).toEqual(['bob']);
});

test('validazione e origine proteggono le scritture', async ({ request }) => {
  const headers = identity('validation');
  expect((await request.post('/api/itineraries', { headers, data: { ...route('invalid'), places: [] } })).status()).toBe(400);
  expect((await request.post('/api/itineraries', { headers: { ...headers, origin: 'https://evil.test' }, data: route('invalid') })).status()).toBe(403);
  expect((await request.delete('/api/itineraries?id=invalid', { headers: { ...headers, origin: 'https://evil.test' } })).status()).toBe(403);
  expect((await request.post('/api/profile', { headers: { ...headers, origin: 'https://evil.test' }, data: { name: 'Test', interest: 'food' } })).status()).toBe(403);
  expect(await saved(request, 'validation')).toEqual([]);
});

test('profilo persistente, isolamento e cache della sessione', async ({ request }) => {
  expect((await request.post('/api/profile', { headers: identity('profile'), data: { name: '  Nicolò Test  ', interest: 'food' } })).status()).toBe(200);
  const response = await request.get('/api/session', { headers: identity('profile') });
  expect(response.headers()['cache-control']).toContain('private, no-store');
  expect(await response.json()).toMatchObject({ user: { email: 'profile@example.test' }, profile: { name: 'Nicolò Test', interest: 'food' }, ai: false });
  expect((await (await request.get('/api/session', { headers: identity('other-profile') })).json()).profile).toBeNull();
  expect((await (await request.get('/api/session')).json()).user).toBeNull();
});

test('Roma e servizi senza chiavi sono utilizzabili senza chiamate esterne', async ({ request }) => {
  const city = await request.get('/api/city?q=Roma');
  expect(city.status()).toBe(200);
  expect(await city.json()).toMatchObject({ city: 'Roma', center: romeCenter, itineraries });
  const reviews = await request.get('/api/reviews?name=Colosseo&lat=41.89&lng=12.49');
  expect(await reviews.json()).toEqual({ available: false, reviews: [] });
  expect((await request.post('/api/chat', { data: { messages: [] } })).status()).toBe(503);
});
