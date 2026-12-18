import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Agreement, Incident, Place } from '../../shared/types';
import { LANE } from '../../shared/seed';

type Props = {
  places: Place[];
  agreements: Agreement[];
  incidents: Incident[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

const GLYPH = { spot: 'P', gate: 'G', overflow: 'V' };

function statusOf(place: Place, agreements: Agreement[], incidents: Incident[]) {
  if (place.kind === 'gate' && incidents.some(i => i.gateId === place.id && i.status === 'open')) return 'blocked';
  const here = agreements.filter(a => a.placeId === place.id);
  if (here.some(a => a.status === 'confirmed')) return 'agreed';
  if (here.some(a => a.status === 'proposed' || a.status === 'countered')) return 'pending';
  return 'open';
}

export function LaneMap({ places, agreements, incidents, selectedId, onSelect }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const select = useRef(onSelect);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(LANE.center, LANE.zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    (m as L.Map & { ro?: ResizeObserver }).ro = ro;
    return () => {
      (m as L.Map & { ro?: ResizeObserver }).ro?.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const p of places) {
      const status = statusOf(p, agreements, incidents);
      const icon = L.divIcon({
        className: 'pin-wrap',
        html: '<div class="pin pin-' + p.kind + ' st-' + status + (p.id === selectedId ? ' sel' : '') + '"><span>' + GLYPH[p.kind] + '</span></div>',
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      });
      L.marker([p.lat, p.lng], { icon, title: p.name, keyboard: true })
        .bindTooltip(p.name, { direction: 'top', offset: [0, -30] })
        .on('click', () => select.current(p.id))
        .addTo(group);
    }
    if (places.length) {
      map.current?.invalidateSize();
      map.current?.fitBounds(L.latLngBounds(places.map(p => [p.lat, p.lng] as [number, number])), { padding: [50, 50], maxZoom: 18 });
    }
  }, [places, agreements, incidents, selectedId]);

  return <div ref={el} className="map" role="application" aria-label="Lane map" />;
}
