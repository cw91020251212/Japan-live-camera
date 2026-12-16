import type { Map as LeafletMap, CircleMarker } from 'leaflet';
import L from 'leaflet';
import { bindUserLocation, type UserLocation } from './user-location-core';

export {
  type UserLocation,
  isJapanCoordinate,
  atlasPointFromGeo,
  locationButtonMarkup,
  bindUserLocation,
} from './user-location-core';

export function bindLeafletUserLocation(button: HTMLButtonElement, map: LeafletMap): () => void {
  return bindLeafletUserLocationWithHook(button, map);
}

export function bindLeafletUserLocationWithHook(
  button: HTMLButtonElement,
  map: LeafletMap,
  onPositionReady?: (position: UserLocation) => void,
): () => void {
  let marker: CircleMarker | undefined;
  const stop = bindUserLocation(button, position => {
    // Leaflet maps embedded in responsive panels can retain a stale viewport
    // size. Refresh it before moving so the new GPS centre is painted reliably.
    map.stop();
    map.invalidateSize({pan: false});
    onPositionReady?.(position);
    marker?.remove();
    marker = L.circleMarker([position.latitude, position.longitude], {
      radius: 8, color: '#fff', weight: 3, fillColor: '#1769aa', fillOpacity: 1,
      className: 'atlas-user-location-marker',
    }).addTo(map);
    marker.bringToFront();
    marker.bindTooltip(`目前位置（誤差約 ${Math.round(position.accuracy)} 米）`, {direction: 'top', offset: [0, -8]});
    map.setView([position.latitude, position.longitude], Math.max(map.getZoom(), 10), {animate: false});
    window.requestAnimationFrame(() => map.invalidateSize({pan: false}));
  });
  return () => { stop(); marker?.remove(); };
}
