import { distance, type Place } from './data';

type GeographicBounds = { south: number; west: number; north: number; east: number };
export type MapBounds = GeographicBounds & { zoom: number; coveredAreas?: GeographicBounds[] };

export function inMapBounds(place: Pick<Place, 'lat' | 'lng'>, bounds: GeographicBounds | null) {
  if (!bounds) return true;
  const longitude = place.lng >= -180 && place.lng <= 180 ? place.lng : ((place.lng + 180) % 360 + 360) % 360 - 180;
  const epsilon = 1e-9;
  const insideLongitude = bounds.west <= bounds.east
    ? longitude >= bounds.west - epsilon && longitude <= bounds.east + epsilon
    : longitude >= bounds.west - epsilon || longitude <= bounds.east + epsilon;
  return place.lat >= bounds.south - epsilon && place.lat <= bounds.north + epsilon && insideLongitude;
}

export function mapPlaces(places: Place[], bounds: MapBounds | null, kind = 'all') {
  return places.filter(place => (kind === 'all' || place.kind === kind) && inMapBounds(place, bounds)
    && !bounds?.coveredAreas?.some(area => inMapBounds(place, area)));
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
