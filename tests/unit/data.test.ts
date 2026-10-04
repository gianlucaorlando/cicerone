import { describe, expect, it } from 'vitest';
import { distance, itineraries, personalize, places, romeCenter, routeKm, type Itinerary, type Place } from '../../app/data';

const stop = (id: string, lng: number, minutes = 20): Place => ({
  id, name: id, lat: 0, lng, minutes, kind: 'culture', address: '', description: '',
});
const sample: Itinerary = {
  ...itineraries[0], city: 'Test', places: [stop('far', 0.01), stop('near', 0.001), stop('middle', 0.005)],
};
const prefs = { duration: 180, interest: 'culture', pace: 'normal', budget: 'medium' };

describe('distanze e itinerari', () => {
  it('restituisce zero per due coordinate identiche', () => expect(distance(romeCenter, romeCenter)).toBe(0));
  it('calcola circa 111.2 km per un grado all’equatore', () => expect(distance([0, 0], [0, 1])).toBeCloseTo(111.195, 2));
  it('è simmetrica', () => expect(distance([45, 9], romeCenter)).toBeCloseTo(distance(romeCenter, [45, 9]), 10));
  it('attraversa correttamente il meridiano 180°', () => expect(distance([0, 179.9], [0, -179.9])).toBeCloseTo(22.239, 2));
  it('include il tratto dal punto di partenza solo quando fornito', () => {
    const route = { ...sample, places: [stop('a', 0.01), stop('b', 0.02)] };
    expect(routeKm(route)).toBeCloseTo(1.112, 2);
    expect(routeKm(route, [0, 0])).toBeCloseTo(2.224, 2);
  });
  it('gestisce un percorso privo di tappe nel calcolo della distanza', () => expect(routeKm({ ...sample, places: [] })).toBe(0));
  it('il catalogo contiene tappe esistenti, uniche e coordinate valide', () => {
    expect(new Set(places.map(p => p.id)).size).toBe(places.length);
    for (const route of itineraries) {
      expect(new Set(route.places.map(p => p.id)).size).toBe(route.places.length);
      for (const p of route.places) {
        expect(places).toContainEqual(p);
        expect(p.lat).toBeGreaterThanOrEqual(-90);
        expect(p.lat).toBeLessThanOrEqual(90);
        expect(p.lng).toBeGreaterThanOrEqual(-180);
        expect(p.lng).toBeLessThanOrEqual(180);
      }
    }
  });
});

describe('personalizzazione del percorso', () => {
  it('sceglie l’interesse richiesto e conserva la partenza', () => {
    const route = personalize(itineraries, { ...prefs, interest: 'food' }, romeCenter);
    expect(route.category).toBe('food');
    expect(route.start).toEqual(romeCenter);
    expect(route.places.every(p => itineraries[1].places.includes(p))).toBe(true);
  });
  it('ordina le tappe a partire dalla più vicina senza modificare il catalogo', () => {
    const before = structuredClone(sample);
    expect(personalize([sample], prefs, [0, 0]).places.map(p => p.id)).toEqual(['near', 'middle', 'far']);
    expect(sample).toEqual(before);
  });
  it('rispetta il tempo disponibile quando almeno una tappa ci sta', () => {
    const route = personalize([sample], { ...prefs, duration: 55 }, [0, 0]);
    expect(route.places).toHaveLength(2);
    expect(route.duration).toBeLessThanOrEqual(55);
  });
  it('conserva la prima tappa anche se richiede più tempo del limite', () => {
    const route = personalize([sample], { ...prefs, duration: 5 }, [0, 0]);
    expect(route.places).toHaveLength(1);
    expect(route.duration).toBeGreaterThan(5);
  });
  it('a ritmo lento non aggiunge tappe rispetto al ritmo normale', () => {
    const normal = personalize([sample], { ...prefs, duration: 65 }, [0, 0]);
    const slow = personalize([sample], { ...prefs, duration: 65, pace: 'slow' }, [0, 0]);
    expect(slow.places.length).toBeLessThanOrEqual(normal.places.length);
    expect(slow.duration).toBeGreaterThanOrEqual(normal.duration);
  });
  it.each(['culture', 'food', 'walk'])('gestisce il budget basso per %s', interest => {
    const route = personalize(itineraries, { ...prefs, interest, budget: 'low' }, romeCenter);
    expect(route.budget).toBe(interest === 'food' ? '€10–20, stima' : 'Visite esterne gratuite');
  });
  it('usa il primo percorso se la categoria non è presente', () => expect(personalize([sample], { ...prefs, interest: 'food' }, [0, 0]).category).toBe('culture'));
  it('assegna identità diverse a due personalizzazioni', () => expect(personalize([sample], prefs, [0, 0]).id).not.toBe(personalize([sample], prefs, [0, 0]).id));
});
