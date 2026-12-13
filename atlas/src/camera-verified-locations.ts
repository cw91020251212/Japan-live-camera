import L from 'leaflet';
// @ts-ignore JSON data is resolved by Vite.
import records from '../data/camera-verified-locations.json';
import sourcesRaw from '../docs/camera-location-sources.json?raw';
import { escapeHtml } from './ui';
import './camera-verified-locations.css';

/** Verified subject/site locations, never inferred camera installation positions. */
export type VerifiedLocation = { ids: string[]; latitude: number; longitude: number; label: string };
type LocationSource = { ids: string[]; latitude?: number; longitude?: number; label?: string; address?: string; coordinateSource?: string; coordinateSources?: string[]; cameraPage?: string; installationSource?: string; coordinateNote?: string; viewTarget?: string };
const locationSources: LocationSource[] = JSON.parse(sourcesRaw);

export function sourcesFor(location: VerifiedLocation): LocationSource | undefined {
  const ids = new Set(location.ids);
  const matches = locationSources.filter(item => Array.isArray(item.ids) && item.ids.length > 0
    && item.ids.every(id => ids.has(id))
    && item.label === location.label && item.latitude === location.latitude && item.longitude === location.longitude);
  const coveredIds = new Set(matches.flatMap(item => item.ids));
  if (!matches.length || location.ids.some(id => !coveredIds.has(id))) return undefined;
  const coordinateSources = [...new Set(matches.flatMap(item => [
    ...(item.coordinateSources ?? []), ...(item.coordinateSource ? [item.coordinateSource] : []),
  ]))];
  const addresses = [...new Set(matches.map(item => item.address).filter((value): value is string => Boolean(value?.trim())))];
  const cameraPages = [...new Set(matches.map(item => item.cameraPage).filter((value): value is string => Boolean(value?.trim())))];
  const installationSources = [...new Set(matches.map(item => item.installationSource).filter((value): value is string => Boolean(value?.trim())))];
  const coordinateNotes = [...new Set(matches.map(item => item.coordinateNote).filter((value): value is string => Boolean(value?.trim())))];
  const viewTargets = [...new Set(matches.map(item => item.viewTarget).filter((value): value is string => Boolean(value?.trim())))];
  return {
    ids: [...location.ids], latitude: location.latitude, longitude: location.longitude, label: location.label,
    ...(addresses.length === 1 ? { address: addresses[0] } : {}), coordinateSources,
    ...(cameraPages.length === 1 ? { cameraPage: cameraPages[0] } : {}),
    ...(installationSources.length === 1 ? { installationSource: installationSources[0] } : {}),
    ...(coordinateNotes.length === 1 ? { coordinateNote: coordinateNotes[0] } : {}),
    ...(viewTargets.length === 1 ? { viewTarget: viewTargets[0] } : {}),
  };
}

function popupMarkup(location: VerifiedLocation): string {
  const source = sourcesFor(location);
  const urls = [...(source?.coordinateSources ?? []), ...(source?.coordinateSource ? [source.coordinateSource] : [])]
    .filter((url, index, all) => /^https:\/\//.test(url) && all.indexOf(url) === index);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location.latitude},${location.longitude}`)}`;
  const sourceMarkup = urls.map((url, index) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">座標來源 ${index + 1}</a>`).join(' · ');
  const installationMarkup = source?.installationSource && /^https:\/\//.test(source.installationSource)
    ? `<a href="${escapeHtml(source.installationSource)}" target="_blank" rel="noopener noreferrer">鏡頭設置設施來源</a>` : '';
  const coordinateNoteMarkup = source?.coordinateNote ? `<p>${escapeHtml(source.coordinateNote)}</p>` : '';
  const viewTargetMarkup = source?.viewTarget ? `<p>鏡頭拍攝目標（與設施代表點不同）：${escapeHtml(source.viewTarget)}</p>` : '';
  return `<div class="ma-verified-location-popup"><strong>${escapeHtml(location.label)}</strong><p>地點座標（非鏡頭安裝位置）：${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}${source?.address ? `<br>${escapeHtml(source.address)}` : ''}</p>${coordinateNoteMarkup}${viewTargetMarkup}<p><a href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">Google 地圖 ↗</a>${sourceMarkup ? ` · ${sourceMarkup}` : ''}${installationMarkup ? ` · ${installationMarkup}` : ''}</p></div>`;
}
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
  marker.bindPopup(popupMarkup(location), { maxWidth: 300 });
  return marker;
}
