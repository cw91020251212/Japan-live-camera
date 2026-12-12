import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type {Feature, FeatureCollection, MultiPolygon, Polygon} from 'geojson';
import {PREFECTURES, REGIONS} from './regions';
import {escapeHtml as esc} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import './heritage-fullscreen.css';
import './history-map.css';

type AreaGeometry = Polygon | MultiPolygon;
type AreaFeature = Feature<AreaGeometry, Record<string, unknown>>;
type AreaCollection = FeatureCollection<AreaGeometry, Record<string, unknown>>;
type LabelRecord = {marker: L.Marker; focus: boolean};

const BASE = import.meta.env.BASE_URL;
const PALETTE = ['#d97842','#527ea7','#6b965c','#ab6e9b','#d0a633','#3d8c83','#bf5960','#7667b2','#8b7b55','#4f8795'];
const GROUPS: Record<string,string> = {
  alliance:'同盟分組', aizu:'會津', bakufu:'幕府', choshu:'長州', hizen:'肥前',
  other:'其他', satsuma:'薩摩', shonai:'庄內', tosa:'土佐',
};
const mounted = new WeakMap<HTMLElement, () => void>();

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  return fetch(url, {signal}).then(async response => {
    if (!response.ok) throw new Error(`資料載入失敗：${response.status}`);
    return response.json() as Promise<T>;
  });
}
function validCollection(value: unknown): value is AreaCollection {
  const data = value as AreaCollection | null;
  return !!data && data.type === 'FeatureCollection' && Array.isArray(data.features) && data.features.length > 0;
}
function keyColor(value: string): string {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}
function centerOf(feature: AreaFeature): L.LatLng {
  const geometry = feature.geometry;
  if (!geometry) return L.latLng(36, 137);
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let bestArea = 0, bestX = 137, bestY = 36;
  for (const polygon of polygons) {
    const ring = polygon[0];
    if (!ring || ring.length < 4) continue;
    let twiceArea = 0, cx = 0, cy = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      const [x1,y1] = ring[i], [x2,y2] = ring[i + 1];
      const cross = x1 * y2 - x2 * y1;
      twiceArea += cross; cx += (x1 + x2) * cross; cy += (y1 + y2) * cross;
    }
    const area = Math.abs(twiceArea / 2);
    if (area > bestArea && Math.abs(twiceArea) > 1e-10) {
      bestArea = area;
      bestX = cx / (3 * twiceArea);
      bestY = cy / (3 * twiceArea);
    }
  }
  return L.latLng(bestY, bestX);
}
function labelMarker(name: string, point: L.LatLng): L.Marker {
  return L.marker(point, {
    keyboard: false, interactive: false, opacity: 0,
    icon: L.divIcon({className:'hm-map-label',html:`<span>${esc(name)}</span>`,iconSize:[1,1],iconAnchor:[0,0]}),
  });
}
function yearText(year: number): string { return `${year} 年`; }

export function mountHistory(root: HTMLElement): void {
  mounted.get(root)?.();
  root.innerHTML = `<section class="hm-page" aria-labelledby="hm-title">
    <header class="hm-heading"><div><p class="hm-kicker">從舊國到都道府縣</p><h1 id="hm-title">日本歷史疆界地圖</h1><p>拖動時間軸，對照 1868 舊國資料與 2019 都道府縣圖層；中間年份是視覺轉場，不是逐年精確疆界。</p></div></header>
    <section class="hm-timeline" aria-label="年代與資料圖層">
      <div class="hm-year-buttons" role="group" aria-label="資料切片年份">
        <button type="button" data-year="1868" aria-pressed="true">1868・舊國</button>
        <button type="button" data-year="2019" aria-pressed="false">2019・都道府縣</button>
      </div>
      <label class="hm-range-label" for="hm-year-range"><span>時間軸</span><output class="hm-year-output" for="hm-year-range">1868 年</output></label>
      <input class="hm-year-range" id="hm-year-range" type="range" min="1868" max="2019" step="1" value="1868" aria-label="拖動選擇地圖轉場年份">
      <div class="hm-event-buttons" role="group" aria-label="沿革事件快捷鍵">
        <button type="button" data-year="1871" aria-pressed="false"><strong>1871</strong><span>廢藩置縣</span></button>
        <button type="button" data-year="1876" aria-pressed="false"><strong>1876</strong><span>筑摩縣廢止</span></button>
      </div>
      <p class="hm-timeline-status" role="status" aria-live="polite"></p>
      <div class="hm-layer-controls" role="group" aria-label="地圖圖層切換">
        <label><input type="checkbox" data-old-layer checked> 1868 舊國界</label>
        <label><input type="checkbox" data-current-layer checked> 2019 縣界</label>
        <label><input type="checkbox" data-label-layer checked> 地名標籤</label>
        <label><input type="checkbox" data-domain-layer> 1868 藩領分組示意</label>
      </div>
      <p class="hm-domain-note" hidden>藩領層只有 35 個分組地物，並非全日本完整藩界；空白地名會保留空白。</p>
    </section>
    <div class="hm-workspace">
      <div class="hm-map-column">
        <div class="wh-map-frame hm-map-frame"><div class="wh-map hm-map" id="hm-interactive-map" role="region" aria-label="日本歷史疆界互動地圖" aria-describedby="hm-map-help"></div>
          <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="hm-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0v-5h5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button>
        </div>
        <p class="hm-map-help" id="hm-map-help">可拖動地圖、雙指縮放，或用左上角加減鍵。放大後會顯示更多地名；點選區域可查看名稱。右上角四角箭頭可全螢幕看圖。</p>
        <div class="hm-legend" aria-label="地圖顏色圖例"><span><i style="--swatch:#d97842"></i>舊國分區</span><span><i style="--swatch:#527ea7"></i>都道府縣</span><span><i class="hm-legend-focus"></i>信濃／長野對照</span></div>
      </div>
      <aside class="hm-reading" aria-label="信濃國與長野縣沿革">
        <section class="hm-comparison"><p class="hm-section-kicker">重點比較</p><h2>信濃國 → 長野縣</h2>
          <p><strong>信濃國</strong>：長野縣官方記載，律令制的科野國在 7 世紀後半成立，713 年改稱「信濃國」。地圖以 1868 年舊國資料凸顯信濃；其邊界是後期近世村界復原，不是 713 年逐點測繪。</p>
          <p><strong>長野縣</strong>：1871 年後，信濃分屬長野縣與筑摩縣；1876 年筑摩縣廢止，飛驒分出後，信濃全域歸長野縣統治。2019 年資料層以長野縣著色標出。</p>
          <p class="hm-event-current" aria-live="polite"></p>
        </section>
        <section class="hm-data-note"><h2>怎樣讀時間軸</h2><p>可拖動時間軸，或按年份按鈕跳到資料切片／沿革事件。疆界資料只有 <strong>1868</strong> 與 <strong>2019</strong> 兩個切片；其間的淡入淡出只是比較用的視覺過場，不代表 1871、1876 或其他年份的精確邊界。1868 舊國資料不含北海道與沖繩。</p><p>色塊用來區分地區，並不代表政治陣營或疆界精度。勾選「藩領分組示意」可查看早 1868 年部分藩領資料。</p></section>
        <details class="hm-sources"><summary>資料來源與授權</summary>
          <p>舊國與早 1868 年藩領資料來自 <a href="https://www.historyomakase.com/en/sources/" target="_blank" rel="noopener noreferrer">History Omakase 資料來源說明</a>，使用本田健一幕末期近世村領域及農林水產省 2015 年農業集落界復原；衍生 GeoJSON 依 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> 提供。舊國幾何為後期歷史重建，不是古代測量界線。藩領檔以群組呈現，並非全數藩界。</p>
          <p>2019 都道府縣界採用本站既有的 MLIT N03 GeoJSON，資料日期為 2019-01-01，來源授權 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>；署名：「國土數值情報（行政區域資料）」（國土交通省、2019年1月1日時點）を加工して作成。中間派生署名：<a href="https://github.com/piuccio/open-data-jp-prefectures-geojson/tree/513fb852832c99470e16b95a30ddd68bf3469dc0" target="_blank" rel="noopener noreferrer">Prefecture dissolve: © 2019 Fabio Crisci, open-data-jp-prefectures-geojson, MIT</a>；<a href="https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/LICENSE" target="_blank" rel="noopener noreferrer">MIT 授權聲明</a>。<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer">MLIT N03-2019 官方資料頁</a>。</p>
          <p>信濃國沿革參考<a href="https://www.pref.nagano.lg.jp/tokei/tyousa/documents/1_sousetsu.pdf" target="_blank" rel="noopener noreferrer">長野縣官方總說</a>；廢藩置縣初設 3 府 302 縣參考<a href="https://www.archives.go.jp/ayumi/kobetsu/m04_1871_04.html" target="_blank" rel="noopener noreferrer">國立公文書館</a>。Geoshape 的 1889 切片目前只含栃木、群馬兩縣，因此沒有拿來代表全國疆界。</p>
          <p>地圖底圖由 OpenStreetMap 提供，授權資訊見地圖右下角。</p>
        </details>
      </aside>
    </div>
  </section>`;

  const get = <T extends Element>(selector: string): T => root.querySelector<T>(selector)!;
  const mapElement = get<HTMLElement>('#hm-interactive-map');
  const frame = get<HTMLElement>('.hm-map-frame');
  const fullscreen = get<HTMLButtonElement>('.wh-fullscreen');
  const range = get<HTMLInputElement>('.hm-year-range');
  const output = get<HTMLOutputElement>('.hm-year-output');
  const status = get<HTMLElement>('.hm-timeline-status');
  const currentEvent = get<HTMLElement>('.hm-event-current');
  const oldToggle = get<HTMLInputElement>('[data-old-layer]');
  const currentToggle = get<HTMLInputElement>('[data-current-layer]');
  const labelToggle = get<HTMLInputElement>('[data-label-layer]');
  const domainToggle = get<HTMLInputElement>('[data-domain-layer]');
  const domainNote = get<HTMLElement>('.hm-domain-note');
  const yearButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year]'));
  const controller = new AbortController();
  let year = 1868;
  let oldLayer: L.GeoJSON | undefined;
  let currentLayer: L.GeoJSON | undefined;
  let domainLayer: L.GeoJSON | undefined;
  let currentReady = false;
  let currentFailed = false;
  let domainLoading = false;
  let domainReady = false;
  const oldLabelLayer = L.layerGroup();
  const currentLabelLayer = L.layerGroup();
  const domainLabelLayer = L.layerGroup();
  const oldLabels: LabelRecord[] = [];
  const currentLabels: LabelRecord[] = [];
  const domainLabels: LabelRecord[] = [];
  const map = L.map(mapElement, {scrollWheelZoom:false,minZoom:3,maxZoom:11,zoomSnap:0.5,zoomDelta:0.5,preferCanvas:true});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom:19,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  map.fitBounds([[24.0,121.0],[46.5,154.2]], {padding:[14,14],animate:false});

  function blend(): number { return Math.max(0,Math.min(1,(year - 1868) / (2019 - 1868))); }
  function historicalName(properties: Record<string, unknown>): string {
    return text(properties.kuni68) || text(properties.kuni) || '名稱未標示';
  }
  function modernName(properties: Record<string, unknown>): string {
    const pref = PREFECTURES.find(item => item.code === text(properties.code));
    return pref?.zh || text(properties.name).replace(/県$/,'縣').replace(/府$/,'府').replace(/都$/,'都') || '都道府縣';
  }
  function makeOldLabel(feature: AreaFeature, layer: L.Layer): void {
    const properties = feature.properties ?? {};
    const name = historicalName(properties);
    const focus = name === '信濃';
    const marker = labelMarker(name, centerOf(feature));
    oldLabelLayer.addLayer(marker); oldLabels.push({marker,focus});
    layer.bindPopup(`<strong>${esc(name)}${focus?'國':''}</strong><br>1868 年舊國資料切片${focus?'<br>現代對照：長野縣':''}`);
  }
  function makeCurrentLabel(feature: AreaFeature, layer: L.Layer): void {
    const properties = feature.properties ?? {};
    const name = modernName(properties);
    const focus = text(properties.code) === '20';
    const marker = labelMarker(name, centerOf(feature));
    currentLabelLayer.addLayer(marker); currentLabels.push({marker,focus});
    layer.bindPopup(`<strong>${esc(name)}</strong><br>MLIT N03 · 2019-01-01${focus?'<br>舊國對照：信濃':''}`);
  }
  function makeDomainLabel(feature: AreaFeature, layer: L.Layer): void {
    const properties = feature.properties ?? {};
    const name = text(properties.name);
    const group = GROUPS[text(properties.g)] ?? '未分類';
    if (name) {
      const marker = labelMarker(name, centerOf(feature));
      domainLabelLayer.addLayer(marker); domainLabels.push({marker,focus:false});
    }
    layer.bindPopup(`<strong>${esc(name || '藩名未標示')}</strong><br>早 1868 年藩領分組：${esc(group)}<br>不是全日本完整藩界`);
  }
  function isShinano(feature: AreaFeature | undefined): boolean {
    const p = feature?.properties ?? {};
    return text(p.kuni68) === '信濃' || text(p.kuni) === '信濃';
  }
  function updateLabels(): void {
    const all = labelToggle.checked && map.getZoom() >= 5.5;
    const selectedOnly = labelToggle.checked;
    const oldOpacity = oldToggle.checked ? 1 - blend() : 0;
    const currentOpacity = currentToggle.checked ? blend() : 0;
    const domainsOpacity = domainToggle.checked ? 1 - blend() : 0;
    for (const item of oldLabels) item.marker.setOpacity((all || (selectedOnly && item.focus)) ? oldOpacity : 0);
    for (const item of currentLabels) item.marker.setOpacity((all || (selectedOnly && item.focus)) ? currentOpacity : 0);
    for (const item of domainLabels) item.marker.setOpacity(all ? domainsOpacity : 0);
  }
  function layerOn(layer: L.Layer | undefined, on: boolean): void {
    if (!layer) return;
    if (on && !map.hasLayer(layer)) layer.addTo(map);
    else if (!on && map.hasLayer(layer)) map.removeLayer(layer);
  }
  function updateBlend(): void {
    const amount = blend();
    if (oldLayer) {
      layerOn(oldLayer, oldToggle.checked && amount < 1);
      oldLayer.setStyle(feature => {
        const target = feature as AreaFeature;
        const focus = isShinano(target);
        return {color:focus?'#5e2d20':'#fffdf5',weight:focus?2.6:0.8,opacity:(oldToggle.checked?1-amount:0)*(focus?1:0.82),fillColor:focus?'#d7653e':keyColor(historicalName(target.properties??{})),fillOpacity:(oldToggle.checked?1-amount:0)*(focus?0.76:0.49)};
      });
    }
    if (currentLayer) {
      layerOn(currentLayer, currentToggle.checked && amount > 0);
      currentLayer.setStyle(feature => {
        const target = feature as AreaFeature;
        const focus = text(target.properties?.code) === '20';
        const code = text(target.properties?.code);
        const pref = PREFECTURES.find(item => item.code === code);
        const regionIndex = pref ? Math.max(0,REGIONS.findIndex(region => region.id === pref.regionId)) : 0;
        return {color:focus?'#173f54':'#fdfbf3',weight:focus?2.6:0.9,opacity:(currentToggle.checked?amount:0)*(focus?1:0.8),fillColor:focus?'#2f91a8':PALETTE[regionIndex%PALETTE.length],fillOpacity:(currentToggle.checked?amount:0)*(focus?0.72:0.4)};
      });
    }
    if (domainLayer) {
      const visible = domainToggle.checked && amount < 0.999;
      layerOn(domainLayer, visible);
      domainLayer.setStyle(feature => {
        const target=feature as AreaFeature;
        const group=text(target.properties?.g);
        return {color:keyColor(group),weight:1.7,dashArray:'4 3',opacity:visible?0.92*(1-amount):0,fillColor:keyColor(group),fillOpacity:visible?0.16*(1-amount):0};
      });
    }
    layerOn(oldLabelLayer, labelToggle.checked);
    layerOn(currentLabelLayer, labelToggle.checked);
    layerOn(domainLabelLayer, labelToggle.checked && domainToggle.checked);
    updateLabels();
  }
  function eventText(value: number): string {
    if (value === 1871) return '1871 年：長野縣官方沿革記載，廢藩置縣及第一次統廢合後，信濃分屬長野縣與筑摩縣。';
    if (value === 1876) return '1876 年：筑摩縣廢止，除飛驒外併入長野縣；信濃全域由長野縣統治。';
    if (value === 1868) return '1868 年舊國資料切片：信濃國以橘紅色標出。';
    if (value === 2019) return currentFailed ? '2019 縣界資料暫時無法載入，請稍後重新整理。' : currentReady ? '2019 年 MLIT 都道府縣資料切片：長野縣以藍綠色標出。' : '正在載入 2019 年都道府縣資料…';
    return '目前是 1868 與 2019 兩個資料切片之間的淡入淡出預覽；此年份沒有獨立的全國疆界圖層。';
  }
  function updateYear(value: number): void {
    year = Math.max(1868,Math.min(2019,value));
    range.value = String(year); output.value = yearText(year); output.textContent = yearText(year);
    yearButtons.forEach(button => button.setAttribute('aria-pressed',String(Number(button.dataset.year)===year)));
    status.textContent = eventText(year);
    currentEvent.textContent = year === 1871 || year === 1876 ? eventText(year) : '';
    updateBlend();
  }
  range.addEventListener('input',() => updateYear(Number(range.value)));
  yearButtons.forEach(button => button.addEventListener('click',() => updateYear(Number(button.dataset.year))));
  oldToggle.addEventListener('change',updateBlend);
  currentToggle.addEventListener('change',updateBlend);
  labelToggle.addEventListener('change',updateBlend);
  domainToggle.addEventListener('change',() => {
    domainNote.hidden = !domainToggle.checked;
    updateBlend();
    if (domainToggle.checked && !domainReady && !domainLoading) void loadDomains();
  });
  map.on('zoomend',updateLabels);

  async function loadCurrent(): Promise<void> {
    try {
      const features = await Promise.all(PREFECTURES.map(async pref => {
        const feature = await fetchJson<AreaFeature>(`${BASE}prefecture-boundaries/${pref.code}.json`,controller.signal);
        if (feature.type !== 'Feature' || feature.properties?.code !== pref.code || !feature.geometry) throw new Error(`Invalid prefecture boundary ${pref.code}`);
        return feature;
      }));
      if (controller.signal.aborted) return;
      const collection: AreaCollection = {type:'FeatureCollection',features};
      currentLayer = L.geoJSON(collection,{style:{color:'#fffdf5',weight:0.9,opacity:0,fillOpacity:0},onEachFeature:makeCurrentLabel});
      currentReady = true;
      updateYear(year);
    } catch (error) {
      if (controller.signal.aborted) return;
      currentFailed = true;
      console.error('Historical map modern boundary data failed',error);
      updateYear(year);
    }
  }
  async function loadDomains(): Promise<void> {
    domainLoading = true;
    try {
      const data = await fetchJson<AreaCollection>(`${BASE}history-data/domains-1868.geojson`,controller.signal);
      if (!validCollection(data)) throw new Error('Invalid 1868 domains GeoJSON');
      if (controller.signal.aborted) return;
      domainLayer = L.geoJSON(data,{style:{color:'#7767a2',weight:1.7,dashArray:'4 3',opacity:0,fillOpacity:0},onEachFeature:makeDomainLabel});
      domainReady = true;
      updateBlend();
    } catch (error) {
      if (!controller.signal.aborted) {
        domainToggle.checked = false; domainNote.hidden = true;
        status.textContent = '1868 藩領示意圖層暫時無法載入。';
        console.error('Historical map domains data failed',error);
      }
    } finally { domainLoading = false; }
  }
  async function loadOld(): Promise<void> {
    try {
      const data = await fetchJson<AreaCollection>(`${BASE}history-data/provinces-1868.geojson`,controller.signal);
      if (!validCollection(data)) throw new Error('Invalid 1868 province GeoJSON');
      if (controller.signal.aborted) return;
      oldLayer = L.geoJSON(data,{style:{color:'#fffdf5',weight:0.8,opacity:1,fillOpacity:0.48},onEachFeature:makeOldLabel});
      oldLayer.addTo(map);
      oldLabelLayer.addTo(map);
      map.fitBounds([[24.0,121.0],[46.5,154.2]],{padding:[14,14],animate:false});
      updateYear(year);
      void loadCurrent();
    } catch (error) {
      if (!controller.signal.aborted) {
        status.textContent = '1868 年舊國疆界資料暫時無法載入。';
        console.error('Historical map old province data failed',error);
      }
    }
  }

  const stopFullscreen = bindAtlasFullscreen(frame,fullscreen,() => {
    map.invalidateSize({pan:true});
    if (frame.classList.contains('is-fullscreen')) map.scrollWheelZoom.enable();
    else map.scrollWheelZoom.disable();
  },() => map.closePopup());
  const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize({pan:false})) : undefined;
  resize?.observe(mapElement);
  const cleanup = () => { controller.abort(); stopFullscreen(); resize?.disconnect(); map.remove(); };
  mounted.set(root,cleanup);
  void loadOld();
}
