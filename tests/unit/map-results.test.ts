import { afterEach, describe, expect, it, vi } from 'vitest';
import { places } from '../../app/data';
import { inMapBounds, mapPlaces, overviewPlaces, mergePlaces, type MapBounds } from '../../app/map-results';
import { GET } from '../../app/api/places/route';

const bounds: MapBounds = { south: 41.89, west: 12.47, north: 41.9, east: 12.49, zoom: 16 };
const request = (bbox: string) => new Request(`http://localhost/api/places?bbox=${encodeURIComponent(bbox)}`);
afterEach(() => vi.unstubAllGlobals());

describe('risultati nell’area della mappa', () => {
  it('include il bordo e riduce i risultati quando l’area si restringe', () => {
    expect(inMapBounds({ lat: bounds.south, lng: bounds.east }, bounds)).toBe(true);
    const small = mapPlaces(places, bounds);
    expect(small.length).toBeLessThan(places.length);
    expect(small.map(p => p.id)).toContain('pantheon');
    expect(small.map(p => p.id)).not.toContain('colosseum');
    expect(mapPlaces(places, null)).toEqual(places);
  });
  it('applica insieme area e categoria senza modificare il catalogo', () => {
    const original = structuredClone(places);
    expect(mapPlaces(places, bounds, 'food').map(p => p.id)).toEqual(['campo', 'roscioli']);
    expect(places).toEqual(original);
  });
  it('gestisce una zona vuota e una vista attraverso l’antimeridiano', () => {
    expect(mapPlaces(places, { ...bounds, south: 0, north: 1 })).toEqual([]);
    const dateline = { ...bounds, south: -10, north: 10, west: 170, east: -170 };
    expect(inMapBounds({ lat: 0, lng: 179 }, dateline)).toBe(true);
    expect(inMapBounds({ lat: 0, lng: -179 }, dateline)).toBe(true);
    expect(inMapBounds({ lat: 0, lng: 0 }, dateline)).toBe(false);
  });
  it('conserva il dettaglio curato, elimina omonimi vicini e mantiene quelli distanti', () => {
    const pantheon = places.find(p => p.id === 'pantheon')!;
    const found = mergePlaces([pantheon], [
      { ...pantheon, id: 'remote', name: ' PÁNTHEON ', description: 'Descrizione remota' },
      { ...pantheon, id: 'far', lat: 45 },
      { ...pantheon, description: 'Altro duplicato per ID' },
    ]);
    expect(found).toEqual([pantheon, { ...pantheon, id: 'far', lat: 45 }]);
  });
  it('riduce progressivamente la densità allontanandosi e restituisce i dettagli riavvicinandosi', () => {
    const original = structuredClone(places);
    const counts = [14, 13, 12, 11, 10, 3].map(zoom => overviewPlaces(places, { ...bounds, zoom }).length);
    expect(counts).toEqual([12, 6, 3, 2, 1, 1]);
    expect(overviewPlaces(places, bounds)).toEqual(places);
    expect(overviewPlaces(places, null)).toEqual(places);
    expect(places).toEqual(original);
  });
  it('distribuisce la panoramica tra luoghi distanti e interessi diversi senza creare pin fittizi', () => {
    const result = overviewPlaces(places, { ...bounds, zoom: 12 });
    expect(new Set(result.map(place => place.kind))).toEqual(new Set(['culture', 'food', 'walk']));
    expect(result[0]).toBe(places[0]);
    expect(result.every(place => places.includes(place))).toBe(true);
    expect(overviewPlaces([], { ...bounds, zoom: 8 })).toEqual([]);
    expect(overviewPlaces([places[0]], { ...bounds, zoom: 8 })).toEqual([places[0]]);
    const food = places.filter(place => place.kind === 'food');
    expect(overviewPlaces(food, { ...bounds, zoom: 13 })).toHaveLength(2);
    expect(overviewPlaces(food, { ...bounds, zoom: 12 })).toHaveLength(1);
    expect(overviewPlaces(food, { ...bounds, zoom: 14 })).toEqual(food);
  });
});

describe('ricerca dei luoghi per bounding box', () => {
  it.each(['', '41.9,,42,13', '91,12,92,13', '42,12,41,13', '41,13,42,12', '0,0,1,1', '41,12,41.1,12.1,7'])('rifiuta l’area %s senza chiamare il provider', async bbox => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    const response = await GET(request(bbox));
    expect([400, 422]).toContain(response.status);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('interroga l’area richiesta, filtra coordinate estranee e aggiunge luoghi nuovi', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ elements: [
      { type: 'node', id: 1, lat: 41.899, lon: 12.48, tags: { name: 'Museo Test', tourism: 'museum' } },
      { type: 'way', id: 2, center: { lat: 41.898, lon: 12.48 }, tags: { name: 'Caffè Test', amenity: 'cafe', 'addr:street': 'Via Test', 'addr:housenumber': '1' } },
      { type: 'node', id: 3, lat: 41.899, lon: 12.48, tags: { name: 'Giardino Test', leisure: 'park' } },
      { type: 'node', id: 4, lat: 43, lon: 12.48, tags: { name: 'Fuori area', tourism: 'museum' } },
      { type: 'node', id: 5, tags: { name: 'Senza coordinate' } },
    ] }));
    vi.stubGlobal('fetch', fetch);
    const response = await GET(request('41.89,12.47,41.9,12.49'));
    const result = await response.json() as { places: typeof places; available: boolean };
    expect(response.status).toBe(200); expect(result.available).toBe(true);
    expect(response.headers.get('cache-control')).toContain('max-age=300');
    const query = fetch.mock.calls[0][1].body.get('data');
    expect(query).toContain('(41.89,12.47,41.9,12.49)');
    expect(result.places.map(p => p.name)).toEqual(expect.arrayContaining(['Pantheon', 'Museo Test', 'Caffè Test', 'Giardino Test']));
    expect(result.places.map(p => p.name)).not.toContain('Fuori area');
    expect(result.places.find(p => p.name === 'Caffè Test')).toMatchObject({ kind: 'food', address: 'Via Test, 1' });
  });
  it('ritorna i luoghi noti della zona senza inventarne altri se il provider fallisce', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const response = await GET(request('41.89,12.47,41.9,12.49'));
    expect(await response.json()).toEqual({ places: mapPlaces(places, bounds), available: false });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it('restituisce una zona vuota quando non ci sono luoghi', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ elements: [] })));
    expect(await (await GET(request('0,0,0.1,0.1'))).json()).toEqual({ places: [], available: true });
  });
  it('tratta una risposta malformata come un guasto senza nascondere i luoghi noti', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ elements: null })));
    expect(await (await GET(request('41.89,12.47,41.9,12.49'))).json()).toEqual({ places: mapPlaces(places, bounds), available: false });
  });
});
