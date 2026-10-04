import { z } from 'zod';
import { places, distance, type Place } from '../../data';
import { inMapBounds, mergePlaces, searchableBounds } from '../../map-results';
import { error, remote } from '../shared';

const bboxSchema = z.tuple([
  z.number().min(-85).max(85), z.number().min(-180).max(180),
  z.number().min(-85).max(85), z.number().min(-180).max(180),
]);

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get('bbox');
  const parts = value?.split(',');
  const parsed = bboxSchema.safeParse(parts?.map(part => part.trim() ? Number(part) : NaN));
  if (!parsed.success) return error('L’area della mappa non è valida.');
  const [south, west, north, east] = parsed.data;
  const bounds = { south, west, north, east, zoom: 14 };
  if (south >= north || west >= east) return error('L’area della mappa non è valida.');
  if (!searchableBounds(bounds)) return error('Avvicina la mappa per cercare luoghi in questa zona.', 422);
  const curated = places.filter(place => inMapBounds(place, bounds));
  const center: [number, number] = [(south + north) / 2, (west + east) / 2];
  const query = `[out:json][timeout:12];(nwr["tourism"~"^(attraction|museum)$"]["name"](${parsed.data.join(',')});nwr["historic"~"^(monument|castle)$"]["name"](${parsed.data.join(',')});nwr["amenity"~"^(restaurant|cafe)$"]["name"](${parsed.data.join(',')});nwr["leisure"="park"]["name"](${parsed.data.join(',')}););out center tags 120;`;
  try {
    const result = await remote('https://overpass-api.de/api/interpreter', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(16000),
    });
    if (!Array.isArray(result.elements)) throw new Error('Invalid discovery response');
    const discovered: Place[] = [];
    for (const item of result.elements.slice(0, 120)) {
      const tags = item.tags;
      const lat = item.lat ?? item.center?.lat, lng = item.lon ?? item.center?.lon;
      if (typeof tags?.name !== 'string' || !tags.name.trim() || !['node', 'way', 'relation'].includes(item.type)
        || !Number.isFinite(item.id) || !Number.isFinite(lat) || !Number.isFinite(lng)
        || !inMapBounds({ lat, lng }, bounds)) continue;
      const kind: Place['kind'] = tags.amenity ? 'food' : tags.leisure ? 'walk' : 'culture';
      discovered.push({
        id: `osm-${item.type}-${item.id}`, name: tags.name.trim().slice(0, 200), lat, lng, kind,
        address: [tags['addr:street'], tags['addr:housenumber']].filter(value => typeof value === 'string').join(', ').slice(0, 300) || 'Indirizzo da verificare',
        description: `${kind === 'food' ? 'Una tappa gastronomica' : kind === 'walk' ? 'Uno spazio per passeggiare' : 'Un luogo da scoprire'} presente su OpenStreetMap. Verifica orari, disponibilità e accessibilità prima di partire.`,
        minutes: kind === 'culture' ? 30 : 20,
      });
    }
    const found = mergePlaces(curated, discovered).sort((a, b) => distance(center, [a.lat, a.lng]) - distance(center, [b.lat, b.lng]));
    return Response.json({ places: found, available: true }, { headers: { 'Cache-Control': 'public, max-age=300' } });
  } catch {
    // The known places remain useful when discovery is unavailable.
    return Response.json({ places: curated, available: false }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
