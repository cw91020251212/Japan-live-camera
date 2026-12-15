export type UserLocation = { latitude: number; longitude: number; accuracy: number };

import type { Map as LeafletMap, CircleMarker } from 'leaflet';
import L from 'leaflet';
import './user-location.css';

const EARTH_RADIUS = 6378137;
const ECCENTRICITY_SQUARED = 0.0066943799901413165;
const LATITUDE_OF_TRUE_SCALE = 37 * Math.PI / 180;
const EQC_X_FACTOR = EARTH_RADIUS * Math.cos(LATITUDE_OF_TRUE_SCALE) /
  Math.sqrt(1 - ECCENTRICITY_SQUARED * Math.sin(LATITUDE_OF_TRUE_SCALE) ** 2);
const MAINLAND = {scale:0.000384177288, tx:332.726443351015, ty:1961.127488351825};
const OKINAWA = {scale:0.000312564634, tx:868.747403723149, ty:1504.889727792512};

/** Japan bounds used by the prefecture-only basemap fallback. */
export function isJapanCoordinate(position: Pick<UserLocation, 'latitude' | 'longitude'>): boolean {
  return position.latitude >= 20 && position.latitude <= 50 && position.longitude >= 122 && position.longitude <= 154;
}

function projectionY(latitude: number): number {
  const phi = latitude * Math.PI / 180;
  const e2 = ECCENTRICITY_SQUARED, e4 = e2 ** 2, e6 = e2 ** 3, e8 = e2 ** 4;
  return EARTH_RADIUS * (
    (1-e2/4-3*e4/64-5*e6/256-175*e8/16384)*phi
    -(3*e2/8+3*e4/32+45*e6/1024+105*e8/4096)*Math.sin(2*phi)
    +(15*e4/256+45*e6/1024+525*e8/16384)*Math.sin(4*phi)
    -(35*e6/3072+175*e8/12288)*Math.sin(6*phi)
    +(315*e8/131072)*Math.sin(8*phi));
}

/** Converts WGS84 GPS coordinates to the 680×700 atlas coordinate system. */
export function atlasPointFromGeo(latitude: number, longitude: number): [number, number] {
  const inset = latitude < 32 && longitude < 133;
  const layout = inset ? OKINAWA : MAINLAND;
  const x = EQC_X_FACTOR * (longitude - 137) * Math.PI / 180;
  return [layout.tx + layout.scale * x, layout.ty - layout.scale * projectionY(latitude)];
}

export function locationButtonMarkup(className = 'atlas-user-location'): string {
	return `<button type="button" class="${className}" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button>`;
}

export function bindUserLocation(
  button: HTMLButtonElement,
  onPosition: (position: UserLocation) => void,
  status?: HTMLElement,
): () => void {
  const initialLabel = button.getAttribute('aria-label') || '定位我目前位置';
  let alive = true;
  let restoreTimer: number | undefined;
  const setMessage = (message: string, temporary = true) => {
    button.title = message;
    button.setAttribute('aria-label', message);
    if (status) status.textContent = message;
    if (temporary) {
      if (restoreTimer !== undefined) window.clearTimeout(restoreTimer);
      restoreTimer = window.setTimeout(() => {
        if (!alive) return;
        button.title = initialLabel;
        button.setAttribute('aria-label', initialLabel);
      }, 5000);
    }
  };
  const locate = () => {
    if (!alive || button.disabled) return;
    if (!('geolocation' in navigator)) { setMessage('此瀏覽器不支援定位'); return; }
    button.disabled = true;
    button.dataset.locationState = 'loading';
    setMessage('正在取得目前位置…', false);
    navigator.geolocation.getCurrentPosition(
      position => {
        if (!alive) return;
        button.disabled = false;
        delete button.dataset.locationState;
        const next = {latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy};
        onPosition(next);
        setMessage('已定位到目前位置');
      },
      error => {
        if (!alive) return;
        button.disabled = false;
        delete button.dataset.locationState;
        const message = error.code === 1 ? '定位權限被拒絕' : error.code === 2 ? '暫時無法取得位置' : '定位逾時，請再試一次';
        setMessage(message);
      },
      {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000},
    );
  };
  button.addEventListener('click', locate);
  return () => {
    alive = false;
    button.removeEventListener('click', locate);
    if (restoreTimer !== undefined) window.clearTimeout(restoreTimer);
  };
}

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
