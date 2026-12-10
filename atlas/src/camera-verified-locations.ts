import L from 'leaflet';
// @ts-ignore JSON data is resolved by Vite.
import records from '../data/camera-verified-locations.json';
import './camera-verified-locations.css';

/** Verified subject/site locations, never inferred camera installation positions. */
export type VerifiedLocation = { ids: string[]; latitude: number; longitude: number; label: string };
export function verifiedLocationFor(id: string, data: unknown = records): VerifiedLocation | null {
  if (!Array.isArray(data)) return null;
  const matches = data.filter((record): record is VerifiedLocation => Boolean(record
    && Array.isArray(record.ids) && record.ids.every((value: unknown) => typeof value === 'string')
    && record.ids.includes(id) && typeof record.label === 'string' && record.label.trim()
    && Number.isFinite(record.latitude) && record.latitude >= -90 && record.latitude <= 90
    && Number.isFinite(record.longitude) && record.longitude >= -180 && record.longitude <= 180));
  // Ambiguous data fails closed rather than choosing a potentially wrong point.
  return matches.length === 1 ? matches[0] : null;
}
export function highlightVerifiedLocation(map: L.Map, location: VerifiedLocation): L.Marker {
  const pane = map.getPane('verified-location') ?? map.createPane('verified-location');
  pane.style.zIndex = '690';
  const marker = L.marker([location.latitude, location.longitude], {
    pane: 'verified-location', keyboard: true, title: `地點：${location.label}（非鏡頭安裝位置）`,
    alt: `地點：${location.label}`, zIndexOffset: 10000,
    icon: L.divIcon({ className: 'ma-verified-location-marker', html: '<span aria-hidden="true">＋</span>', iconSize: [56, 56], iconAnchor: [28, 28] }),
  }).addTo(map);
  marker.getElement()?.setAttribute('aria-label', `地點：${location.label}；非鏡頭安裝位置。按 Escape 返回本組鏡頭。`);
  return marker;
}
