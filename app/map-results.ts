import { distance, type Place } from './data';

export type MapBounds = { south: number; west: number; north: number; east: number; zoom: number };

export function inMapBounds(place: Pick<Place, 'lat' | 'lng'>, bounds: MapBounds | null) {
  if (!bounds) return true;
  const longitude = place.lng >= -180 && place.lng <= 180 ? place.lng : ((place.lng + 180) % 360 + 360) % 360 - 180;
  const epsilon = 1e-9;
  const insideLongitude = bounds.west <= bounds.east
    ? longitude >= bounds.west - epsilon && longitude <= bounds.east + epsilon
    : longitude >= bounds.west - epsilon || longitude <= bounds.east + epsilon;
  return place.lat >= bounds.south - epsilon && place.lat <= bounds.north + epsilon && insideLongitude;
}

export function mapPlaces(places: Place[], bounds: MapBounds | null, kind = 'all') {
  return places.filter(place => (kind === 'all' || place.kind === kind) && inMapBounds(place, bounds));
}

// A city overview shows a small, geographically spread selection. Each extra
// zoom level doubles the available detail; the full area is shown from level 14.
export function overviewPlaces(places: Place[], bounds: MapBounds | null) {
  if (!bounds || bounds.zoom >= 14) return places;
  const detail = 2 ** (bounds.zoom - 14);
  const limit = Math.max(1, Math.min(Math.floor(16 * detail), Math.ceil(places.length * detail)));
  if (places.length <= limit) return places;
  const selected = [places[0]];
  const remaining = new Set(places.slice(1));
  while (selected.length < limit) {
    let next: Place | undefined, best = -1;
    const represented = new Set(selected.map(place => place.kind));
    for (const candidate of remaining) {
      const separation = Math.min(...selected.map(place => distance([place.lat, place.lng], [candidate.lat, candidate.lng])));
      const score = separation + (represented.has(candidate.kind) ? 0 : 1);
      if (score > best) { next = candidate; best = score; }
    }
    if (!next) break;
    selected.push(next); remaining.delete(next);
  }
  const ids = new Set(selected.map(place => place.id));
  return places.filter(place => ids.has(place.id));
}

export function mergePlaces(curated: Place[], discovered: Place[]) {
  const result = [...curated];
  const normalize = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  for (const place of discovered) {
    if (result.some(existing => existing.id === place.id || (
      normalize(existing.name) === normalize(place.name)
      && distance([existing.lat, existing.lng], [place.lat, place.lng]) < 0.15
    ))) continue;
    result.push(place);
  }
  return result;
}

export function searchableBounds(bounds: MapBounds) {
  return bounds.west < bounds.east && bounds.north - bounds.south <= 0.6 && bounds.east - bounds.west <= 0.9;
}
