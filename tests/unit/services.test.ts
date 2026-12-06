import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock('next/headers', () => ({ headers: async () => state.headers }));
import { env } from './cloudflare';
import { GET as city } from '../../app/api/city/route';
import { POST as walking } from '../../app/api/route/route';
import { GET as reviews } from '../../app/api/reviews/route';
import { POST as chat } from '../../app/api/chat/route';
import { itineraries, places, romeCenter } from '../../app/data';

const request = (path: string, body: unknown) => new Request(`http://localhost${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const chatInput = { messages: [{ role: 'user', content: 'Una passeggiata breve' }], city: 'Roma', places, prefs: { duration: 120, interest: 'culture', pace: 'slow', budget: 'low' }, date: null, origin: romeCenter };
const json = (body: unknown) => Response.json(body);
beforeEach(() => {
  for (const key of Object.keys(env)) delete env[key];
  state.headers = new Headers();
});
afterEach(() => vi.unstubAllGlobals());

describe('città e luoghi', () => {
  it.each(['Roma', 'rome', ' ROMA '])('usa il catalogo curato per %s senza richieste esterne', async q => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const response = await city(new Request(`http://localhost/api/city?q=${encodeURIComponent(q)}`));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ city: 'Roma', places, itineraries });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('mantiene la posizione quando si trova nei dintorni di Roma', async () => {
    const response = await city(new Request('http://localhost/api/city?lat=41.9&lng=12.49'));
    expect(await response.json()).toMatchObject({ city: 'Roma', center: [41.9, 12.49] });
  });
  it('chiede un nome e segnala una città non trovata', async () => {
    expect((await city(new Request('http://localhost/api/city'))).status).toBe(400);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ features: [] })));
    expect((await city(new Request('http://localhost/api/city?q=Inesistente'))).status).toBe(404);
  });
  it('genera categorie, elimina duplicati e scarta coordinate mancanti', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ features: [{ geometry: { coordinates: [11.25, 43.77] }, properties: { name: 'Firenze' } }] })).mockResolvedValueOnce(json({ elements: [
      { type: 'node', id: 1, lat: 43.771, lon: 11.25, tags: { name: 'Museo', tourism: 'museum' } },
      { type: 'way', id: 2, center: { lat: 43.772, lon: 11.25 }, tags: { name: 'Forno', amenity: 'restaurant', cuisine: 'pizza;italian' } },
      { type: 'node', id: 3, lat: 43.773, lon: 11.25, tags: { name: 'Giardino', leisure: 'park' } },
      { type: 'node', id: 4, lat: 43.774, lon: 11.25, tags: { name: 'Museo', tourism: 'museum' } },
      { type: 'node', id: 5, tags: { name: 'Senza coordinate' } },
    ] }));
    vi.stubGlobal('fetch', fetch);
    const response = await city(new Request('http://localhost/api/city?q=Firenze'));
    const data = await response.json() as { center: number[]; places: unknown[]; itineraries: { category: string }[] };
    expect(response.status).toBe(200);
    expect(data.center).toEqual([43.77, 11.25]);
    expect(data.places).toHaveLength(3);
    expect(data.itineraries.map((r: { category: string }) => r.category)).toEqual(['culture', 'food', 'walk']);
    expect(fetch.mock.calls[0][0]).toContain('lang=default');
    expect(fetch.mock.calls[1][1].method).toBe('POST');
    expect(fetch.mock.calls[1][1].body.get('data')).toContain('out body center 90;');
  });
  it('gestisce un guasto del servizio senza inventare luoghi', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const response = await city(new Request('http://localhost/api/city?q=Firenze'));
    expect(response.status).toBe(503);
    expect(await response.json()).toHaveProperty('error');
  });
  it('restituisce la città risolta anche quando entrambi i fornitori dei luoghi falliscono', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({ features: [{ geometry: { coordinates: [135.77, 35.01] }, properties: { name: 'Kyoto' } }] })).mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    const response = await city(new Request('http://localhost/api/city?q=Kyoto'));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ city: 'Kyoto', center: [35.01, 135.77], places: [], itineraries: [], available: false });
  });
  it('restituisce la città anche se la ricerca non trova punti di interesse', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(json({ features: [{ geometry: { coordinates: [11.25, 43.77] }, properties: { name: 'Firenze' } }] })).mockResolvedValueOnce(json({ elements: [] })));
    const response = await city(new Request('http://localhost/api/city?q=Firenze'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ city: 'Firenze', center: [43.77, 11.25], places: [], itineraries: [] });
  });
});

describe('percorso pedonale', () => {
  it('inverte latitudine/longitudine solo al confine con OSRM', async () => {
    const fetch = vi.fn().mockResolvedValue(json({ code: 'Ok', routes: [{ geometry: { coordinates: [[12.48, 41.89], [12.49, 41.9]] }, distance: 1400, duration: 900 }] }));
    vi.stubGlobal('fetch', fetch);
    const response = await walking(request('/api/route', { coordinates: [[41.89, 12.48], [41.9, 12.49]] }));
    expect(fetch.mock.calls[0][0]).toContain('12.48,41.89;12.49,41.9');
    expect(await response.json()).toEqual({ coordinates: [[41.89, 12.48], [41.9, 12.49]], distance: 1400, duration: 900 });
  });
  it('non chiama OSRM con coordinate non valide', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await walking(request('/api/route', { coordinates: [[91, 12], [41, 12]] }))).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('restituisce un errore esplicito se non esiste un percorso', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ code: 'NoRoute', routes: [] })));
    expect((await walking(request('/api/route', { coordinates: [[41, 12], [42, 12]] }))).status).toBe(503);
  });
});

describe('recensioni Tripadvisor', () => {
  it('senza chiave indica che le recensioni non sono disponibili', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect(await (await reviews(new Request('http://localhost/api/reviews?name=Colosseo'))).json()).toEqual({ available: false, reviews: [] });
    expect(fetch).not.toHaveBeenCalled();
  });
  it('scarta un omonimo distante e usa il risultato vicino', async () => {
    env.TRIPADVISOR_API_KEY = 'test-only-not-a-real-key';
    const fetch = vi.fn()
      .mockResolvedValueOnce(json({ data: [{ location_id: 'wrong' }, { location_id: 'right' }] }))
      .mockResolvedValueOnce(json({ latitude: '45', longitude: '9' }))
      .mockResolvedValueOnce(json({ latitude: '41.89021', longitude: '12.49223', rating: '4.5', num_reviews: '10', web_url: 'https://www.tripadvisor.it/test' }))
      .mockResolvedValueOnce(json({ data: [{ id: 'review-1', title: 'Da vedere' }] }));
    vi.stubGlobal('fetch', fetch);
    const response = await reviews(new Request('http://localhost/api/reviews?name=Colosseo&lat=41.89021&lng=12.49223'));
    expect(await response.json()).toMatchObject({ available: true, rating: '4.5', reviews: [{ id: 'review-1' }] });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls[3][0]).toContain('/right/reviews');
  });
  it('un guasto non produce valutazioni inventate', async () => {
    env.TRIPADVISOR_API_KEY = 'test-only-not-a-real-key';
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await (await reviews(new Request('http://localhost/api/reviews?name=Colosseo&lat=41.89&lng=12.49'))).json()).toEqual({ available: false, reviews: [] });
  });
});

describe('assistente AI con provider simulato', () => {
  function authenticated(count = 1) {
    env.OPENAI_API_KEY = 'test-only-not-a-real-key';
    state.headers = new Headers({ 'oai-authenticated-user-id': 'unit-user', 'oai-authenticated-user-email': 'unit@example.test' });
    const first = vi.fn().mockResolvedValue({ count });
    const bind = vi.fn().mockReturnValue({ first });
    env.DB = { prepare: vi.fn().mockReturnValue({ bind }) };
    return { first, bind };
  }
  it('senza configurazione propone la modalità guidata', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await chat(request('/api/chat', chatInput))).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('richiede l’accesso prima di usare il provider', async () => {
    env.OPENAI_API_KEY = 'test-only-not-a-real-key';
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await chat(request('/api/chat', chatInput))).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('rifiuta contenuti troppo lunghi e richieste cross-origin', async () => {
    authenticated(); const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await chat(request('/api/chat', { ...chatInput, messages: [{ role: 'user', content: 'x'.repeat(5001) }] }))).status).toBe(400);
    expect((await chat(new Request('http://localhost/api/chat', { method: 'POST', headers: { origin: 'https://evil.test' } }))).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('blocca il 41° messaggio senza chiamate a pagamento', async () => {
    authenticated(41); const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    expect((await chat(request('/api/chat', chatInput))).status).toBe(429);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('accetta solo ID presenti nel catalogo e usa output strutturato', async () => {
    const { bind } = authenticated();
    const fetch = vi.fn().mockResolvedValue(json({ output: [{ content: [{ type: 'output_text', text: JSON.stringify({ message: 'Ecco una passeggiata.', placeIds: ['pantheon', 'inventato', 'navona'], destination: null }) }] }] }));
    vi.stubGlobal('fetch', fetch);
    const response = await chat(request('/api/chat', chatInput));
    expect(await response.json()).toEqual({ message: 'Ecco una passeggiata.', placeIds: ['pantheon', 'navona'] });
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.store).toBe(false);
    expect(body.text.format).toMatchObject({ type: 'json_schema', strict: true });
    expect(bind.mock.calls[0][0]).toMatch(/^unit-user:\d{4}-\d{2}-\d{2}$/);
  });
  const guideReply = (result: unknown) => json({ output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] });
  it.each([
    { requested: 'Torino', city: 'Torino', center: [45.07, 7.69] },
    { requested: 'Parigi', city: 'Paris', center: [48.85, 2.35] },
    { requested: 'Kyoto', city: 'Kyoto', center: [35.01, 135.77] },
  ])('carica $requested e costruisce la risposta sui nuovi luoghi, consumando un solo messaggio', async ({ requested, city, center }) => {
    const { bind } = authenticated();
    const fetch = vi.fn()
      .mockResolvedValueOnce(guideReply({ message: 'Cerco la città richiesta.', placeIds: ['pantheon'], destination: requested }))
      .mockResolvedValueOnce(json({ features: [{ geometry: { coordinates: [center[1], center[0]] }, properties: { name: city } }] }))
      .mockResolvedValueOnce(json({ elements: [{ type: 'node', id: 700, lat: center[0], lon: center[1], tags: { name: 'Museo locale', tourism: 'museum' } }] }))
      .mockResolvedValueOnce(guideReply({ message: `Ecco il tuo percorso a ${city}.`, placeIds: ['osm-node-700', 'pantheon', 'inventato', 'osm-node-700'], destination: null }));
    vi.stubGlobal('fetch', fetch);
    const messages = [...chatInput.messages, { role: 'user', content: `Vorrei visitare ${requested}` }];
    const response = await chat(request('/api/chat', { ...chatInput, messages, date: '2026-12-10', origin: [41.9, 12.49] }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      message: `Ecco il tuo percorso a ${city}.`, placeIds: ['osm-node-700'],
      destination: { city, center, places: [{ id: 'osm-node-700' }], itineraries: [{ city }] },
    });
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('q')).toBe(requested);
    const updated = JSON.parse(fetch.mock.calls[3][1].body);
    expect(JSON.parse(updated.input[0].content)).toMatchObject({ city, origin: center, places: [{ id: 'osm-node-700' }], prefs: chatInput.prefs, date: '2026-12-10' });
    expect(updated.input.slice(1)).toEqual(messages);
    expect(bind).toHaveBeenCalledTimes(1);
  });
  it.each([null, ' ROMA '])('non cerca altre città quando destination è %s', async destination => {
    authenticated();
    const fetch = vi.fn().mockResolvedValue(guideReply({ message: 'Restiamo a Roma.', placeIds: ['pantheon'], destination }));
    vi.stubGlobal('fetch', fetch);
    expect(await (await chat(request('/api/chat', chatInput))).json()).toEqual({ message: 'Restiamo a Roma.', placeIds: ['pantheon'] });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('mantiene un errore esplicito quando la città richiesta non è trovata', async () => {
    authenticated();
    const fetch = vi.fn().mockResolvedValueOnce(guideReply({ message: 'Cerco la destinazione.', placeIds: [], destination: 'Inesistente' })).mockResolvedValueOnce(json({ features: [] }));
    vi.stubGlobal('fetch', fetch);
    const response = await chat(request('/api/chat', chatInput));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Non ho trovato questa città. Prova un altro nome.' });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('mantiene la destinazione risolta se la seconda risposta AI fallisce', async () => {
    authenticated();
    const fetch = vi.fn()
      .mockResolvedValueOnce(guideReply({ message: 'Torniamo a Roma.', placeIds: [], destination: 'Roma' }))
      .mockResolvedValueOnce(json({ output: [] }));
    vi.stubGlobal('fetch', fetch);
    const response = await chat(request('/api/chat', { ...chatInput, city: 'Torino' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ destination: { city: 'Roma', center: romeCenter }, placeIds: [], message: expect.stringContaining('Non riesco a creare il percorso') });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('sposta la destinazione senza inventare tappe quando il fornitore dei luoghi è guasto', async () => {
    authenticated();
    const fetch = vi.fn()
      .mockResolvedValueOnce(guideReply({ message: 'Andiamo a Kyoto.', placeIds: [], destination: 'Kyoto' }))
      .mockResolvedValueOnce(json({ features: [{ geometry: { coordinates: [135.77, 35.01] }, properties: { name: 'Kyoto' } }] }))
      .mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetch);
    const response = await chat(request('/api/chat', chatInput));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ destination: { city: 'Kyoto', center: [35.01, 135.77], available: false, places: [], itineraries: [] }, placeIds: [], message: expect.stringContaining('Riprova') });
    expect(fetch.mock.calls.filter(call => call[0] === 'https://api.openai.com/v1/responses')).toHaveLength(1);
  });
  it('limita il cambio a una sola destinazione e scarta le tappe della città precedente', async () => {
    authenticated();
    const fetch = vi.fn()
      .mockResolvedValueOnce(guideReply({ message: 'Torniamo a Roma.', placeIds: [], destination: 'Roma' }))
      .mockResolvedValueOnce(guideReply({ message: 'Ecco la passeggiata.', placeIds: ['navona', 'torino-museo'], destination: 'Torino' }));
    vi.stubGlobal('fetch', fetch);
    const response = await chat(request('/api/chat', { ...chatInput, city: 'Torino' }));
    expect(await response.json()).toMatchObject({ placeIds: ['navona'], destination: { city: 'Roma', center: romeCenter } });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('gestisce una risposta del provider malformata', async () => {
    authenticated(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ output: [] })));
    expect((await chat(request('/api/chat', chatInput))).status).toBe(503);
  });
});
