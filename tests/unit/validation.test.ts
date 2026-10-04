import { afterEach, describe, expect, it, vi } from 'vitest';
import { coordinate, error, readBody, remote, routeSchema, sameOrigin } from '../../app/api/shared';
import { itineraries } from '../../app/data';

afterEach(() => vi.unstubAllGlobals());
describe('validazione e richieste HTTP', () => {
  it.each([[91, 12], [41, 181], [NaN, 12], ['41', 12], [41]].map(value => ({ value })))('rifiuta coordinate non valide $value', ({ value }) => expect(coordinate.safeParse(value).success).toBe(false));
  it('accetta un itinerario curato con data e partenza', () => expect(routeSchema.parse({ ...itineraries[0], date: '2026-10-09', start: [41.9, 12.5] })).toMatchObject({ date: '2026-10-09' }));
  it.each([
    { places: [] }, { places: Array(13).fill(itineraries[0].places[0]) }, { duration: -1 },
    { category: 'other' }, { image: 'https://evil.test/image.jpg' }, { date: 'domani' },
    { start: [91, 12] }, { title: 'x'.repeat(201) },
  ])('rifiuta un itinerario non valido %j', patch => expect(routeSchema.safeParse({ ...itineraries[0], ...patch }).success).toBe(false));
  it('rimuove campi extra dal percorso salvato', () => expect(routeSchema.parse({ ...itineraries[0], user_id: 'another-user' })).not.toHaveProperty('user_id'));
  it('blocca una scrittura cross-origin e accetta richieste interne', () => {
    expect(sameOrigin(new Request('http://localhost/api/profile', { headers: { origin: 'https://evil.test' } }))).toBe(false);
    expect(sameOrigin(new Request('http://localhost/api/profile', { headers: { origin: 'http://localhost' } }))).toBe(true);
    expect(sameOrigin(new Request('http://localhost/api/profile'))).toBe(true);
  });
  it('legge JSON e rifiuta JSON malformato', async () => {
    expect(await readBody(new Request('http://localhost', { method: 'POST', body: '{"ok":true}' }))).toEqual({ ok: true });
    await expect(readBody(new Request('http://localhost', { method: 'POST', body: '{' }))).rejects.toThrow();
  });
  it('limita il corpo anche senza Content-Length', async () => {
    await expect(readBody(new Request('http://localhost', { method: 'POST', body: 'x'.repeat(70001) }))).rejects.toThrow('Body too large');
    await expect(readBody(new Request('http://localhost', { method: 'POST', headers: { 'content-length': '70001' }, body: '{}' }))).rejects.toThrow('Body too large');
  });
  it('gli errori hanno stato esplicito e non sono memorizzati in cache', async () => {
    const response = error('Riprova', 503);
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'Riprova' });
  });
  it('le richieste esterne includono identificazione e mantengono il segnale del chiamante', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    expect(await remote('https://example.test/data', { signal, headers: { Accept: 'application/json' } })).toEqual({ ok: true });
    expect(fetch.mock.calls[0][1].signal).toBe(signal);
    expect(fetch.mock.calls[0][1].headers['User-Agent']).toContain('Cicerone');
    expect(fetch.mock.calls[0][1].headers.Accept).toBe('application/json');
  });
  it('propaga indisponibilità e risposte non JSON dei servizi esterni', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(new Response('not json'));
    vi.stubGlobal('fetch', fetch);
    await expect(remote('https://example.test')).rejects.toThrow();
    await expect(remote('https://example.test')).rejects.toThrow();
  });
});
