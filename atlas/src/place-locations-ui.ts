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

const indexByData = new WeakMap<PlaceLocationData, Map<string, PlaceLocation>>();

function indexLocations(data: PlaceLocationData): Map<string, PlaceLocation> {
  let index = indexByData.get(data);
  if (!index) {
    index = new Map<string, PlaceLocation>();
    for (const item of data.locations) {
      if (!index.has(item.id)) index.set(item.id, item);
    }
    indexByData.set(data, index);
  }
  return index;
}

export function getPlaceLocationFromData(id: string, expectedName: string | undefined, data: PlaceLocationData): PlaceLocation | null {
  const location = indexLocations(data).get(id);
  return location && (!expectedName || location.name === expectedName) ? location : null;
}

export function googleMapsPlaceUrl(location: Pick<PlaceLocation, 'address' | 'mapQuery' | 'latitude' | 'longitude'>): string {
  const query = Number.isFinite(location.latitude) && Number.isFinite(location.longitude)
    ? `${location.latitude},${location.longitude}` : location.mapQuery ?? location.address ?? '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function googleMapsStreetViewUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${encodeURIComponent(`${latitude},${longitude}`)}`;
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
