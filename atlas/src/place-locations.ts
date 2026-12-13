import locationDataRaw from '../data/place-locations.json?raw';

export type PlaceLocationKind = 'address' | 'entrance' | 'trailhead' | 'representative';
export type PlaceLocationSource = { label: string; url: string };
export type PlaceLocation = {
  id: string;
  name: string;
  kind: PlaceLocationKind;
  label: string;
  address?: string;
  mapQuery?: string;
  latitude?: number;
  longitude?: number;
  sources: PlaceLocationSource[];
};
export type PlaceLocationData = { asOf: string; locations: PlaceLocation[] };

const ID_PATTERN = /^(?:sight:\d{2}:\d+|guide:\d{2}:\d+|castle:[a-z0-9-]+|mountain:m\d{3}|heritage-site:\d+|heritage-component:\d+:\d+|article:[a-z0-9-]+)$/;
const KINDS = new Set<PlaceLocationKind>(['address', 'entrance', 'trailhead', 'representative']);
function validId(value: string): boolean {
  if (!ID_PATTERN.test(value)) return false;
  const prefecture = value.match(/^(?:sight|guide):(\d{2}):/);
  if (prefecture && (Number(prefecture[1]) < 1 || Number(prefecture[1]) > 47)) return false;
  const mountain = value.match(/^mountain:m(\d{3})$/);
  return !mountain || (Number(mountain[1]) >= 1 && Number(mountain[1]) <= 100);
}

function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function normalizePlaceLocations(input: unknown): PlaceLocationData {
  const data = input as Partial<PlaceLocationData> | null;
  const counts = new Map<string, number>();
  for (const item of Array.isArray(data?.locations) ? data.locations : []) {
    if (item && typeof item.id === 'string') counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
  }
  const locations: PlaceLocation[] = [];
  const seen = new Set<string>();
  for (const item of Array.isArray(data?.locations) ? data.locations : []) {
    if (!item || typeof item.id !== 'string' || !validId(item.id) || seen.has(item.id) || counts.get(item.id) !== 1
      || typeof item.name !== 'string' || !item.name.trim() || !KINDS.has(item.kind)
      || typeof item.label !== 'string' || !item.label.trim()) continue;
    const address = typeof item.address === 'string' && item.address.trim() && !/[\u0000-\u001f\u007f]/.test(item.address) ? item.address.trim() : undefined;
    const mapQuery = typeof item.mapQuery === 'string' && item.mapQuery.trim().length <= 256 && !/[\u0000-\u001f\u007f]/.test(item.mapQuery) ? item.mapQuery.trim() : undefined;
    const latitude = typeof item.latitude === 'number' && Number.isFinite(item.latitude) ? item.latitude : undefined;
    const longitude = typeof item.longitude === 'number' && Number.isFinite(item.longitude) ? item.longitude : undefined;
    const hasLat = latitude !== undefined, hasLon = longitude !== undefined;
    if (hasLat !== hasLon) continue;
    if (hasLat && (latitude < 20 || latitude > 50 || longitude! < 122 || longitude! > 154)) continue;
    if (!address && !hasLat && !mapQuery) continue;
    const sources = (Array.isArray(item.sources) ? item.sources : []).flatMap(source => {
      const url = safeHttpsUrl(source?.url);
      return url && typeof source?.label === 'string' && source.label.trim()
        ? [{ label: source.label.trim(), url }] : [];
    });
    if (!sources.length) continue;
    seen.add(item.id);
    locations.push({
      id: item.id,
      name: item.name.trim(),
      kind: item.kind,
      label: item.label.trim(),
      ...(address ? { address } : {}),
      ...(mapQuery ? { mapQuery } : {}),
      ...(hasLat ? { latitude, longitude } : {}),
      sources,
    });
  }
  return { asOf: typeof data?.asOf === 'string' ? data.asOf : '', locations };
}

const parsed = normalizePlaceLocations(JSON.parse(locationDataRaw));
export const PLACE_LOCATIONS = parsed;

export function getPlaceLocation(id: string, expectedName?: string, data: PlaceLocationData = PLACE_LOCATIONS): PlaceLocation | null {
  const location = data.locations.find(item => item.id === id);
  return location && (!expectedName || location.name === expectedName) ? location : null;
}

export function googleMapsPlaceUrl(location: Pick<PlaceLocation, 'address' | 'mapQuery' | 'latitude' | 'longitude'>): string {
  const query = Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    ? `${location.latitude},${location.longitude}` : location.mapQuery ?? location.address ?? '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function textNode<K extends keyof HTMLElementTagNameMap>(document: Document, tag: K, className: string, text: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** Append an explicitly labelled location, Google Maps link and source citations. */
export function appendPlaceLocation(target: HTMLElement, location: PlaceLocation | null): void {
  if (!location) return;
  const row = textNode(target.ownerDocument, 'p', 'place-location', '');
  row.dataset.locationId = location.id;
  row.append(textNode(target.ownerDocument, 'strong', 'place-location-label', `${location.label}：`));
  if (location.address) row.append(textNode(target.ownerDocument, 'span', 'place-location-address', location.address));
  else if (location.mapQuery && !Number.isFinite(location.latitude)) row.append(textNode(target.ownerDocument, 'span', 'place-location-address', `地圖查詢：${location.mapQuery}`));
  if (Number.isFinite(location.latitude) && Number.isFinite(location.longitude)) {
    const coordinates = `${location.latitude!.toFixed(5)}, ${location.longitude!.toFixed(5)}`;
    row.append(textNode(target.ownerDocument, 'span', 'place-location-coordinates', `${location.address ? ' · ' : ''}${coordinates}`));
  }
  const map = target.ownerDocument.createElement('a');
  map.className = 'place-location-map';
  map.href = googleMapsPlaceUrl(location);
  map.target = '_blank';
  map.rel = 'noopener noreferrer';
  map.textContent = 'Google 地圖 ↗';
  map.setAttribute('aria-label', `${location.name}・${location.label}・在 Google 地圖開啟`);
  row.append(' · ', map);
  const sources = textNode(target.ownerDocument, 'span', 'place-location-sources', '來源：');
  location.sources.forEach((source, index) => {
    if (index) sources.append(' · ');
    const link = target.ownerDocument.createElement('a');
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer external';
    link.textContent = source.label;
    link.setAttribute('aria-label', `${location.name}・位置來源：${source.label}（新分頁）`);
    sources.append(link);
  });
  row.append(' ', sources);
  target.append(row);
}

export function locationCoordinates(location: PlaceLocation | null, fallback: readonly [number, number]): readonly [number, number] {
  return location && Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    ? [location.latitude!, location.longitude!]
    : fallback;
}
