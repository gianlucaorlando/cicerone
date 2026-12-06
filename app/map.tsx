'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crosshair, Layers, LoaderCircle, MapPin, Minus, Plus } from 'lucide-react';
import type { Place, Itinerary } from './data';
import type { MapBounds } from './map-results';
declare global { interface Window { L: any; } }
let leaflet: Promise<any> | null = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!leaflet) leaflet = new Promise((resolve, reject) => {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(link);
    const script = document.createElement('script'); script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve(window.L);
    script.onerror = () => { leaflet = null; reject(new Error('Mappa non disponibile')); };
    document.head.appendChild(script);
  });
  return leaflet;
}
const glyphs = {
  culture: '<path d="M3 10h18M5 10v9m5-9v9m4-9v9m5-9v9M3 21h18M2 7l10-5 10 5z"/>',
  food: '<path d="M4 2v7c0 3 6 3 6 0V2M7 2v20M20 22V2c-5 4-5 10 0 10"/>',
  walk: '<path d="M5 20l5-7-3-3 4-5 4 5 4 1M12 13l3 7"/><circle cx="15" cy="3" r="2"/>',
};
type Props = {
  center: [number, number]; origin: [number, number] | null; places: Place[]; route: Itinerary | null;
  onPlace: (place: Place) => void; onLocate: () => void; panelOpen: boolean;
  onViewportChange: (bounds: MapBounds, userInteraction: boolean) => void; searching: boolean;
};

export default function CityMap({ center, origin, places, route, onPlace, onLocate, panelOpen, onViewportChange, searching }: Props) {
  const element = useRef<HTMLDivElement>(null), map = useRef<any>(null), markers = useRef<any>(null), lines = useRef<any>(null);
  const placeCallback = useRef(onPlace), viewportCallback = useRef(onViewportChange), manualMovement = useRef(false);
  const publishViewport = useRef<(() => void) | null>(null);
  placeCallback.current = onPlace; viewportCallback.current = onViewportChange;
  const [ready, setReady] = useState(false), [error, setError] = useState(false), [routed, setRouted] = useState(false);

  useEffect(() => {
    let live = true;
    loadLeaflet().then(L => {
      if (!live || !element.current) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const instance = L.map(element.current, { zoomControl: false, scrollWheelZoom: true, inertia: !reduceMotion, zoomAnimation: !reduceMotion, fadeAnimation: !reduceMotion, markerZoomAnimation: !reduceMotion }).setView(center, 14);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 }).addTo(instance);
      map.current = instance; markers.current = L.layerGroup().addTo(instance); lines.current = L.layerGroup().addTo(instance);
      const publish = () => {
        const bounds = instance.getBounds();
        const wrap = (longitude: number) => ((longitude + 180) % 360 + 360) % 360 - 180;
        const wholeWorld = bounds.getEast() - bounds.getWest() >= 360;
        const canvas = element.current!.getBoundingClientRect();
        const guide = element.current!.closest('.workspace')?.querySelector('.explore-pane')?.getBoundingClientRect();
        const coveredAreas: NonNullable<MapBounds['coveredAreas']> = [];
        if (guide && guide.width && guide.height) {
          const left = Math.max(canvas.left, guide.left), right = Math.min(canvas.right, guide.right);
          const top = Math.max(canvas.top, guide.top), bottom = Math.min(canvas.bottom, guide.bottom);
          if (left < right && top < bottom) {
            const northwest = instance.containerPointToLatLng([left - canvas.left, top - canvas.top]);
            const southeast = instance.containerPointToLatLng([right - canvas.left, bottom - canvas.top]);
            coveredAreas.push({ south: southeast.lat, west: wrap(northwest.lng), north: northwest.lat, east: wrap(southeast.lng) });
          }
        }
        viewportCallback.current({ south: Math.max(-85, bounds.getSouth()), west: wholeWorld ? -180 : wrap(bounds.getWest()), north: Math.min(85, bounds.getNorth()), east: wholeWorld ? 180 : wrap(bounds.getEast()), zoom: instance.getZoom(), coveredAreas }, manualMovement.current);
        manualMovement.current = false;
      };
      publishViewport.current = publish;
      const markMovement = () => { manualMovement.current = true; };
      const keyboard = (event: KeyboardEvent) => { if (['+', '-', '=', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) markMovement(); };
      const touch = (event: TouchEvent) => { if (event.touches.length > 1) markMovement(); };
      const canvas = element.current;
      instance.on('moveend', publish).on('dragstart', markMovement);
      canvas.addEventListener('wheel', markMovement, { passive: true, capture: true });
      canvas.addEventListener('dblclick', markMovement, true);
      canvas.addEventListener('keydown', keyboard, true);
      canvas.addEventListener('touchstart', touch, { passive: true });
      const resize = new ResizeObserver(() => { instance.invalidateSize(); publish(); }); resize.observe(canvas);
      const guide = canvas.closest('.workspace')?.querySelector('.explore-pane');
      if (guide) resize.observe(guide);
      instance._cleanup = () => {
        resize.disconnect(); canvas.removeEventListener('wheel', markMovement, true); canvas.removeEventListener('dblclick', markMovement, true);
        canvas.removeEventListener('keydown', keyboard, true); canvas.removeEventListener('touchstart', touch);
      };
      setReady(true); publish();
    }).catch(() => setError(true));
    return () => { live = false; publishViewport.current = null; if (map.current) { map.current._cleanup?.(); map.current.remove(); map.current = null; } };
  }, []);

  // The guide changes what can be seen, without changing the map's camera.
  useLayoutEffect(() => { if (ready) publishViewport.current?.(); }, [panelOpen, ready]);

  // Changing the guide visibility must preserve the area and zoom chosen by the user.
  useEffect(() => {
    if (!ready || !map.current) return;
    manualMovement.current = false;
    map.current.setView(center, 14, { animate: false });
    if (window.innerWidth > 800 && panelOpen) {
      const width = document.querySelector('.explore-pane')?.getBoundingClientRect().width ?? 0;
      map.current.panBy([-width / 2, 0], { animate: false });
    }
  }, [center, ready]);

  useEffect(() => {
    if (!ready || !markers.current) return;
    const L = window.L; markers.current.clearLayers();
    const shown = route?.places ?? places;
    for (const [index, place] of shown.entries()) {
      const icon = L.divIcon({ className: 'custom-map-pin', iconSize: [42, 48], iconAnchor: [21, 46], html: `<div class="pin ${place.kind}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[place.kind]}</svg>${route ? `<span class="pin-number">${index + 1}</span>` : ''}</div>` });
      const marker = L.marker([place.lat, place.lng], { icon, title: place.name, keyboard: true }).addTo(markers.current);
      const open = () => { marker.getElement()?.focus({ preventScroll: true }); placeCallback.current(place); };
      marker.on('click', open).on('keydown', ({ originalEvent }: { originalEvent: KeyboardEvent }) => {
        if (originalEvent.key === 'Enter' || originalEvent.key === ' ') { originalEvent.preventDefault(); originalEvent.stopPropagation(); open(); }
      });
    }
    if (origin) L.circleMarker(origin, { radius: 7, color: '#fff', weight: 3, fillColor: '#2679ed', fillOpacity: 1 }).addTo(markers.current);
  }, [ready, places, route, origin]);

  // Repaint results independently from route fitting, so zooming cannot fit the route again.
  useEffect(() => {
    if (!ready || !lines.current || !map.current) return;
    const L = window.L; lines.current.clearLayers(); setRouted(false);
    if (!route) return;
    const coordinates = [...(route.start ? [route.start] : []), ...route.places.map(place => [place.lat, place.lng] as [number, number])];
    if (coordinates.length < 2) return;
    const line = L.polyline(coordinates, { color: '#eb652f', weight: 4, opacity: .8, dashArray: '7 8' }).addTo(lines.current);
    const panelWidth = window.innerWidth > 800 && panelOpen ? (document.querySelector('.explore-pane')?.getBoundingClientRect().width ?? 0) + 35 : 0;
    const mobileBottom = window.innerWidth <= 800 ? document.querySelector(panelOpen ? '.explore-pane' : '.map-route-card')?.getBoundingClientRect().top : undefined;
    const bottomPadding = mobileBottom !== undefined ? Math.max(150, (element.current?.getBoundingClientRect().bottom ?? window.innerHeight) - mobileBottom + 60) : 150;
    manualMovement.current = false;
    map.current.fitBounds(L.latLngBounds(coordinates), { paddingTopLeft: [panelWidth + 50, window.innerWidth <= 800 ? (panelOpen ? 120 : 170) : 90], paddingBottomRight: [window.innerWidth <= 800 ? 80 : 65, bottomPadding], maxZoom: 15, animate: false });
    const abort = new AbortController();
    fetch('/api/route', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ coordinates }), signal: abort.signal })
      .then(response => response.json()).then((data: any) => { if (abort.signal.aborted || !data.coordinates) return; line.setLatLngs(data.coordinates); line.setStyle({ dashArray: null }); setRouted(true); }).catch(() => {});
    return () => abort.abort();
  }, [ready, route, panelOpen]);

  function zoom(direction: number) {
    if (!map.current) return;
    manualMovement.current = true;
    direction > 0 ? map.current.zoomIn() : map.current.zoomOut();
  }
  return <section className="map-pane" aria-label="Mappa interattiva delle tappe">
    <div ref={element} className="map-canvas" />
    {error && <div className="map-error"><MapPin /><p>La mappa non è raggiungibile.</p><button onClick={() => window.location.reload()}>Riprova</button></div>}
    <div className={`map-label${searching ? ' is-loading' : ''}`} aria-live="polite" aria-busy={searching}>
      {searching ? <LoaderCircle className="spin" size={18} aria-hidden="true"/> : <MapPin size={16} aria-hidden="true"/>}
      <span>{searching ? 'Caricamento risultati…' : route ? 'Il tuo itinerario' : `${places.length} ${places.length === 1 ? 'luogo' : 'luoghi'} in questa zona`}</span>
    </div>
    {searching && <span className="sr-only" role="status">Caricamento dei risultati della mappa.</span>}
    <div className="map-buttons"><button aria-label="Ingrandisci mappa" onClick={() => zoom(1)}><Plus size={21} /></button><button aria-label="Riduci mappa" onClick={() => zoom(-1)}><Minus size={21} /></button><button aria-label="Usa la mia posizione" onClick={onLocate}><Crosshair size={21} /></button></div>
    <div className="map-legend"><span><i className="culture" /> Cultura</span><span><i className="food" /> Sapori</span><span><i className="walk" /> Passeggiate</span></div>
    {route && <div className="map-route-card"><span className="route-card-icon"><Layers size={22} /></span><div><strong>{route.title}</strong><small>{route.places.length} tappe · {routed ? 'Percorso pedonale' : 'Collegamento indicativo tra tappe'}</small></div><span className="route-count">{route.places.length}</span></div>}
  </section>;
}
