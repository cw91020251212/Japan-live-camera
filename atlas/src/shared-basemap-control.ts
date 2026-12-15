import L from 'leaflet';
import {mountOpenFreeMap, type OpenFreeMapBasemap} from './openfreemap-basemap';
import land from './camera-land.json';
import './shared-basemap-control.css';

export type SharedBasemapMode = 'original' | 'prefectures' | 'streets' | 'minimal';
export type SharedBasemapControl = {destroy(): void; setMode(mode: SharedBasemapMode): void};
export type SharedBasemapOptions = {
  originalLayers?: readonly L.Layer[];
  originalLabel?: string;
  initialMode?: SharedBasemapMode;
};

const streetAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const prefecturePalette = ['#b8d7c1','#f2c5b6','#ead99f','#b9d3ea'];

export function mountSharedBasemapControl(
  map: L.Map,
  host: HTMLElement,
  options: SharedBasemapOptions = {},
): SharedBasemapControl {
  const originalLayers = [...(options.originalLayers ?? [])];
  const hasOriginal = originalLayers.length > 0;
  const initialMode = options.initialMode ?? (hasOriginal ? 'original' : 'streets');
  const control = document.createElement('div');
  control.className = 'atlas-basemap-control';
  control.setAttribute('aria-label', '地圖底圖選擇');
  const label = document.createElement('label');
  label.textContent = '底圖';
  const select = document.createElement('select');
  select.setAttribute('aria-label', '選擇地圖底圖');
  if (hasOriginal) {
    const option = document.createElement('option');
    option.value = 'original';
    option.textContent = options.originalLabel ?? '原有專題底圖';
    select.append(option);
  }
  for (const [value, text] of [['prefectures', '都道府縣色塊'], ['streets', '道路地圖'], ['minimal', '純白清晰道路']] as const) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  label.append(select);
  control.append(label);
  host.append(control);
  L.DomEvent?.disableClickPropagation?.(control);
  L.DomEvent?.disableScrollPropagation?.(control);

  let mode: SharedBasemapMode = hasOriginal && initialMode === 'original' ? 'original' : initialMode === 'prefectures' ? 'prefectures' : initialMode === 'minimal' ? 'minimal' : 'streets';
  let streetLayer: L.TileLayer | null = null;
  let prefectureLayer: L.GeoJSON | null = null;
  let openFreeMap: OpenFreeMapBasemap | null = null;
  let opening = false;
  let destroyed = false;

  const hasLayer = (layer: L.Layer) => typeof map.hasLayer === 'function' && map.hasLayer(layer);
  const removeLayer = (layer: L.Layer) => { if (hasLayer(layer)) map.removeLayer(layer); };
  const removeOriginal = () => { for (const layer of originalLayers) removeLayer(layer); };
  const addOriginal = () => { for (const layer of originalLayers) if (!hasLayer(layer)) layer.addTo(map); };
  const removeStreet = () => { if (streetLayer) removeLayer(streetLayer); };
  const addStreet = () => {
    streetLayer ??= L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: streetAttribution});
    streetLayer.addTo(map);
    streetLayer.bringToBack?.();
  };
  const removePrefectures = () => { if (prefectureLayer) removeLayer(prefectureLayer); };
  const addPrefectures = () => {
    prefectureLayer ??= L.geoJSON(land as never, {
      style: feature => ({color: '#3e5348', weight: 0.7, opacity: 0.9, fillColor: prefecturePalette[(feature?.properties as {color?: number})?.color ?? 0] ?? prefecturePalette[0], fillOpacity: 1}),
      interactive: false,
    });
    prefectureLayer.addTo(map).bringToBack();
  };
  const closeOpenFreeMap = () => { openFreeMap?.destroy(); openFreeMap = null; };
  const ensureOpenFreeMap = () => {
    if (opening || openFreeMap || destroyed) return;
    opening = true;
    void mountOpenFreeMap(map).then(base => {
      opening = false;
      if (destroyed || mode !== 'minimal') { base.destroy(); return; }
      openFreeMap = base;
    }).catch(() => { opening = false; });
  };

  const setMode = (next: SharedBasemapMode) => {
    if (destroyed) return;
    mode = next === 'original' && hasOriginal ? 'original' : next === 'prefectures' ? 'prefectures' : next === 'minimal' ? 'minimal' : 'streets';
    select.value = mode;
    if (mode === 'original') { closeOpenFreeMap(); removeStreet(); removePrefectures(); addOriginal(); }
    else if (mode === 'prefectures') { closeOpenFreeMap(); removeOriginal(); removeStreet(); addPrefectures(); }
    else if (mode === 'streets') { closeOpenFreeMap(); removeOriginal(); removePrefectures(); addStreet(); }
    else { removeOriginal(); removeStreet(); removePrefectures(); ensureOpenFreeMap(); }
  };
  const onChange = () => setMode(select.value as SharedBasemapMode);
  select.addEventListener('change', onChange);
  setMode(mode);

  return {
    setMode,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      select.removeEventListener('change', onChange);
      closeOpenFreeMap();
      removeStreet();
      removePrefectures();
      removeOriginal();
      streetLayer = null;
      control.remove();
    },
  };
}
