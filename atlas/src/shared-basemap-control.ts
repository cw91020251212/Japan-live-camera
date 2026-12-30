import L from 'leaflet';
import {mountOpenFreeMap, type OpenFreeMapBasemap} from './openfreemap-basemap';
import {PREFECTURES} from './regions';
import './shared-basemap-control.css';
import {mountMapLoadStatus, type MapLoadStatusController} from './map-load-status';
import {createRequestGeneration} from './request-generation';

type LandData = typeof import('./camera-land.json');
let cachedLand: LandData | null = null;
let landPromise: Promise<LandData> | null = null;
function loadLand(): Promise<LandData> {
  if (cachedLand) return Promise.resolve(cachedLand);
  landPromise ??= import('./camera-land.json').then(mod => {
    cachedLand = mod.default;
    return cachedLand;
  });
  return landPromise;
}

export type SharedBasemapMode = 'original' | 'prefectures' | 'streets' | 'minimal';
export type SharedBasemapControl = {destroy(): void; setMode(mode: SharedBasemapMode): void};
export type SharedBasemapOptions = {
  originalLayers?: readonly L.Layer[];
  originalLabel?: string;
  initialMode?: SharedBasemapMode;
  compact?: boolean;
};

const streetAttribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const prefecturePalette = ['#b8d7c1','#f2c5b6','#ead99f','#b9d3ea'];
const tintColor=(color:string,lighten:boolean)=>{
  const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
  return `#${channels.map(value=>Math.round(value+(lighten?255-value:-value)*.22).toString(16).padStart(2,'0')).join('')}`;
};
const prefectureGradientId=(index:number)=>`atlas-pref-gradient-${index}`;
const prefectureGradientFill=(index:number)=>`url(#${prefectureGradientId(index)})`;
const prefectureGradientDefinitions=()=>prefecturePalette.map((color,index)=>`<linearGradient id="${prefectureGradientId(index)}" x1="0%" y1="100%" x2="100%" y2="0%" color-interpolation="sRGB"><stop offset="0%" stop-color="${tintColor(color,false)}"/><stop offset="100%" stop-color="${tintColor(color,true)}"/></linearGradient>`).join('');
const prefectureNames = new Map(PREFECTURES.map(pref => [pref.code, pref.zh.replace(/[縣府]$/u, '').replace(/^東京都$/u, '東京')]));

export function mountSharedBasemapControl(
  map: L.Map,
  host: HTMLElement,
  options: SharedBasemapOptions = {},
): SharedBasemapControl {
  const originalLayers = [...(options.originalLayers ?? [])];
  const hasOriginal = originalLayers.length > 0;
  const initialMode = options.initialMode ?? (hasOriginal ? 'original' : 'streets');
  const control = document.createElement('div');
  control.className = options.compact ? 'atlas-basemap-control atlas-basemap-control--icon' : 'atlas-basemap-control';
  control.setAttribute('aria-label', '地圖底圖選擇');
  const label = document.createElement('label');
  if (!options.compact) label.textContent = '底圖';
  const select = document.createElement('select');
  select.setAttribute('aria-label', '選擇地圖底圖');
  if (options.compact) {
    select.classList.add('atlas-basemap-icon-select');
    select.title = '選擇地圖底圖';
  }
  if (hasOriginal) {
    const option = document.createElement('option');
    option.value = 'original';
    option.textContent = options.originalLabel ?? '原有專題底圖';
    select.append(option);
  }
  for (const [value, text] of [['prefectures', '都道府縣色塊'], ['streets', '道路地圖'], ['minimal', 'OpenFreeMap Positron（道路／地名）']] as const) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }
  label.append(select);
  control.append(label);
  host.append(control);
  let status: MapLoadStatusController | null = null;
  L.DomEvent?.disableClickPropagation?.(control);
  L.DomEvent?.disableScrollPropagation?.(control);

  let mode: SharedBasemapMode = hasOriginal && initialMode === 'original' ? 'original' : initialMode === 'prefectures' ? 'prefectures' : initialMode === 'minimal' ? 'minimal' : 'streets';
  let streetLayer: L.TileLayer | null = null;
  let prefectureLayer: L.GeoJSON | null = null;
  let loadingPrefectures = false;
  const prefectureRequest = createRequestGeneration();
  const prefectureNameHost = document.createElement('div');
  prefectureNameHost.className = 'atlas-prefecture-names';
  const prefectureNamesPane = typeof map.getPane === 'function' && typeof map.createPane === 'function'
    ? (map.getPane('atlasPrefectureNames') ?? map.createPane('atlasPrefectureNames'))
    : null;
  if (prefectureNamesPane) {
    prefectureNamesPane.style.zIndex = '430';
    prefectureNamesPane.style.pointerEvents = 'none';
    if (typeof prefectureNamesPane.append === 'function') prefectureNamesPane.append(prefectureNameHost);
    else prefectureNamesPane.appendChild?.(prefectureNameHost);
  }
  let prefectureNameElements: Array<{element: HTMLSpanElement; anchor: L.LatLng}> = [];
  const ensurePrefectureNames = (land: LandData) => {
    if (prefectureNameElements.length) return;
    prefectureNameElements = (land.features as unknown as Array<{properties?: {code?: string; anchor?: [number, number]}}>)
      .map(feature => {
        const code = feature.properties?.code;
        const anchor = feature.properties?.anchor;
        const name = code ? prefectureNames.get(code) : undefined;
        if (!code || !name || !anchor) return null;
        const element = document.createElement('span');
        element.className = 'atlas-prefecture-name';
        element.textContent = name;
        element.dataset.code = code;
        prefectureNameHost.append(element);
        return {element, anchor: L.latLng(anchor[1], anchor[0])};
      }).filter((item): item is {element: HTMLSpanElement; anchor: L.LatLng} => item !== null);
  };
  let moving = false;
  const onMoveStart = () => { moving = true; prefectureNameHost.hidden = true; };
  const refreshPrefectureNames = () => {
    moving = false;
    const visible = mode === 'prefectures' && map.getZoom() >= 6;
    prefectureNameHost.hidden = !visible || !prefectureNamesPane;
    if (!visible) return;
    for (const item of prefectureNameElements) {
      const point = map.latLngToLayerPoint(item.anchor);
      const left = `${point.x}px`, top = `${point.y}px`;
      if (item.element.style.left !== left) item.element.style.left = left;
      if (item.element.style.top !== top) item.element.style.top = top;
    }
  };
  map.on('movestart zoomstart', onMoveStart);
  map.on('moveend zoomend resize', refreshPrefectureNames);
  let openFreeMap: OpenFreeMapBasemap | null = null;
  let opening = false;
  let destroyed = false;

  const hasLayer = (layer: L.Layer) => typeof map.hasLayer === 'function' && map.hasLayer(layer);
  const removeLayer = (layer: L.Layer) => { if (hasLayer(layer)) map.removeLayer(layer); };
  const removeOriginal = () => { for (const layer of originalLayers) removeLayer(layer); };
  const addOriginal = () => { for (const layer of originalLayers) if (!hasLayer(layer)) layer.addTo(map); };
  const removeStreet = () => {
    status?.setStatus('ready');
    if (streetLayer) removeLayer(streetLayer);
  };
  const addStreet = () => {
    streetLayer ??= L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, updateWhenZooming: false, keepBuffer: 1, attribution: streetAttribution});
    streetLayer.addTo(map);
    streetLayer.bringToBack?.();
    status ??= mountMapLoadStatus(host, () => streetLayer?.redraw());
    // A layer can be removed and re-added without being reconstructed. Make the
    // status surface represent this new active load instead of a prior error.
    status.setStatus('loading', '地圖載入中…');
    status.track(streetLayer);
  };
  const removePrefectures = () => { if (prefectureLayer) removeLayer(prefectureLayer); };
  const mountPrefectureLayer = (land: LandData) => {
    if (destroyed || mode !== 'prefectures') return;
    ensurePrefectureNames(land);
    prefectureLayer ??= L.geoJSON(land as never, {
      style: feature => { const index=(feature?.properties as {color?: number})?.color ?? 0; return {color: '#3e5348', weight: 0.7, opacity: 0.9, fillColor: prefectureGradientFill(index), fillOpacity: 1}; },
      interactive: false,
    });
    prefectureLayer.addTo(map).bringToBack();
    const first=prefectureLayer.getLayers().find(layer => (layer as L.Path).getElement?.()) as L.Path|undefined;
    const element=first?.getElement?.();
    const root=(element as SVGPathElement|undefined)?.ownerSVGElement;
    if(root&&!root.querySelector('defs[data-atlas-prefecture-gradients]')) root.insertAdjacentHTML('afterbegin',`<defs data-atlas-prefecture-gradients="true">${prefectureGradientDefinitions()}</defs>`);
    refreshPrefectureNames();
  };
  const addPrefectures = () => {
    if (cachedLand) { mountPrefectureLayer(cachedLand); return; }
    if (loadingPrefectures) return;
    loadingPrefectures = true;
    const request = prefectureRequest.next();
    void loadLand().then(land => {
      loadingPrefectures = false;
      if (!prefectureRequest.isCurrent(request.generation)) return;
      mountPrefectureLayer(land);
    }).catch(() => {
      if (!prefectureRequest.isCurrent(request.generation)) return;
      // Do not permanently cache a rejected dynamic import: a later mode
      // switch must be able to recover after a transient network failure.
      landPromise = null;
      loadingPrefectures = false;
    });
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
    refreshPrefectureNames();
  };
  const onChange = () => setMode(select.value as SharedBasemapMode);
  select.addEventListener('change', onChange);
  setMode(mode);

  return {
    setMode,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      prefectureRequest.dispose();
      select.removeEventListener('change', onChange);
      closeOpenFreeMap();
      status?.destroy();
      status = null;
      removeStreet();
      removePrefectures();
      removeOriginal();
      map.off?.('movestart zoomstart', onMoveStart);
      map.off?.('moveend zoomend resize', refreshPrefectureNames);
      prefectureNameHost.remove();
      streetLayer = null;
      control.remove();
    },
  };
}
