import { afterEach, describe, expect, it, vi } from 'vitest';
import { places } from '../../app/data';
import { inMapBounds, mapPlaces, mergePlaces, type MapBounds } from '../../app/map-results';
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
  it('esclude dalla lista soltanto i punti coperti dal pannello, mantenendo il catalogo', () => {
    const original = structuredClone(places);
    const coveredAreas = [{ south: 41.898, west: 12.476, north: 41.899, east: 12.478 }];
    expect(mapPlaces(places, { ...bounds, coveredAreas }).map(place => place.id)).not.toContain('pantheon');
    expect(mapPlaces(places, { ...bounds, coveredAreas }).map(place => place.id)).toContain('navona');
    expect(mapPlaces(places, { ...bounds, coveredAreas: [] }).map(place => place.id)).toContain('pantheon');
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
  it('allargando l’area aggiunge luoghi senza nascondere quelli già visibili', () => {
    const near = mapPlaces(places, bounds);
    const wider = { south: 41.88, west: 12.46, north: 41.91, east: 12.50, zoom: 13 };
    const expanded = mapPlaces(places, wider);
    expect(expanded.length).toBeGreaterThan(near.length);
    expect(expanded.map(place => place.id)).toEqual(expect.arrayContaining(near.map(place => place.id)));
    expect(expanded).toEqual(places);
    for (const zoom of [12, 11, 10, 3]) expect(mapPlaces(places, { ...wider, zoom })).toEqual(expanded);
  });
  it('l’unzoom conserva tutti i luoghi della categoria scelta, anche nella vista ampia', () => {
    const wider = { south: 41.88, west: 12.46, north: 41.91, east: 12.50, zoom: 10 };
    const food = places.filter(place => place.kind === 'food');
    const near = mapPlaces(places, bounds, 'food');
    const expanded = mapPlaces(places, wider, 'food');
    expect(expanded).toEqual(food);
    expect(expanded.length).toBeGreaterThan(near.length);
    expect(expanded.map(place => place.id)).toEqual(expect.arrayContaining(near.map(place => place.id)));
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
    // Overpass tags-only output omits the node coordinates needed for map pins.
    expect(query).toContain('out body center 120;');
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
  it('recupera nuovi pin dal ripiego quando il primo provider restituisce HTML con HTTP 200', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response('<html>runtime error: database unavailable</html>'))
      .mockResolvedValueOnce(Response.json({ elements: [
        { type: 'node', id: 8, lat: 41.899, lon: 12.48, tags: { name: 'Museo recuperato', tourism: 'museum' } },
      ] }));
    vi.stubGlobal('fetch', fetch);
    const result = await (await GET(request('41.89,12.47,41.9,12.49'))).json() as { available: boolean; places: typeof places };
    expect(result.available).toBe(true);
    expect(result.places).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'Museo recuperato', lat: 41.899, lng: 12.48 })]));
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).not.toBe(fetch.mock.calls[1][0]);
  });
  it('non considera un ripiego regionale vuoto una ricerca riuscita dopo un guasto', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ elements: [] }));
    vi.stubGlobal('fetch', fetch);
    expect(await (await GET(request('41.89,12.47,41.9,12.49'))).json()).toEqual({ places: mapPlaces(places, bounds), available: false });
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
