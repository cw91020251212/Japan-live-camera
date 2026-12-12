import type {Feature, FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon} from 'geojson';
import {PREFECTURES, REGIONS} from './regions';
import {PREF_GEOMETRY, MAP_FRAME, PREF_COASTLINE} from './prefecture-map-geometry';
import {HISTORY_LAND_UNDERLAYS} from './history-land-underlay';
import {PREFECTURE_LABELS} from './prefecture-labels';
import {PREFECTURE_LABEL_FONT,visibleMapLabels} from './map-label-layout';
import {bindAtlasViewport, type AtlasView} from './atlas-viewport';
import {escapeHtml as esc} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import './heritage-fullscreen.css';
import './history-map.css';

type AreaGeometry = Polygon | MultiPolygon;
type AreaFeature = Feature<AreaGeometry, Record<string, unknown>>;
type AreaCollection = FeatureCollection<AreaGeometry, Record<string, unknown>>;
type LineGeometry = LineString | MultiLineString;
type LineFeature = Feature<LineGeometry, Record<string, unknown>>;
type LineCollection = FeatureCollection<LineGeometry, Record<string, unknown>>;
type XY = [number, number];

const BASE = import.meta.env.BASE_URL;
// This is the exact palette and 47-piece geometry used by the existing prefecture atlas.
const PREFECTURE_PALETTE = ['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
const HISTORY_PALETTE = ['#d97842','#527ea7','#6b965c','#ab6e9b','#d0a633','#3d8c83','#bf5960','#7667b2','#8b7b55','#4f8795'];
const GROUPS: Record<string,string> = {
  alliance:'同盟分組', aizu:'會津', bakufu:'幕府', choshu:'長州', hizen:'肥前',
  other:'其他', satsuma:'薩摩', shonai:'庄內', tosa:'土佐',
};
const mounted = new WeakMap<HTMLElement, () => void>();
const svgNS = 'http://www.w3.org/2000/svg';
const EARTH_RADIUS = 6378137;
const ECCENTRICITY_SQUARED = 0.0066943799901413165;
const LATITUDE_OF_TRUE_SCALE = 37 * Math.PI / 180;
const EQC_X_FACTOR = EARTH_RADIUS * Math.cos(LATITUDE_OF_TRUE_SCALE) /
  Math.sqrt(1 - ECCENTRICITY_SQUARED * Math.sin(LATITUDE_OF_TRUE_SCALE) ** 2);
// Values below are reproduced from generate-prefecture-geometry.py using its checked,
// Natural Earth 5.1.1 source archive. They place GeoJSON on the same 680 x 700 atlas.
const MAINLAND = {scale:0.000384177288, tx:332.726443351015, ty:1961.127488351825};
const OKINAWA = {scale:0.000312564634, tx:868.747403723149, ty:1504.889727792512};
// One dissolved silhouette avoids independent clip edges at prefecture seams.
const MAINLAND_CLIP = `<path d="${PREF_COASTLINE}" clip-rule="evenodd"/>`;
const PREFECTURE_CLIPS = PREFECTURES.map(pref =>
  `<clipPath id="hm-clip-${pref.code}" clipPathUnits="userSpaceOnUse"><path d="${PREF_GEOMETRY[pref.code].d}" clip-rule="evenodd"/></clipPath>`).join('');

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
function validLineCollection(value: unknown): value is LineCollection {
  const data = value as LineCollection | null;
  return !!data && data.type === 'FeatureCollection' && Array.isArray(data.features) &&
    data.features.length > 0 && data.features.every(feature =>
      feature.type === 'Feature' && !!feature.geometry &&
      (feature.geometry.type === 'LineString' || feature.geometry.type === 'MultiLineString'));
}
function keyColor(value: string): string {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return HISTORY_PALETTE[hash % HISTORY_PALETTE.length];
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
function mapPoint(position: number[], inset = false): XY {
  const [longitude, latitude] = position;
  const layout = inset ? OKINAWA : MAINLAND;
  const x = EQC_X_FACTOR * (longitude - 137) * Math.PI / 180;
  return [layout.tx + layout.scale * x, layout.ty - layout.scale * projectionY(latitude)];
}
function pathForGeometry(geometry: AreaGeometry, inset = false): string {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let d = '';
  for (const polygon of polygons) for (const ring of polygon) {
    if (!ring.length) continue;
    const points = ring.map(position => mapPoint(position, inset));
    d += `M${points.map(([x,y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}Z`;
  }
  return d;
}
function pathForLineGeometry(geometry: LineGeometry): string {
  const lines=geometry.type==='LineString'?[geometry.coordinates]:geometry.coordinates;
  return lines.map(line=>`M${line.map(position=>{const [x,y]=mapPoint(position);return `${x.toFixed(2)},${y.toFixed(2)}`;}).join('L')}`).join('');
}
function centerOf(geometry: AreaGeometry): XY {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let bestArea = 0, best: XY = [340,350];
  for (const polygon of polygons) {
    const ring = polygon[0];
    if (!ring || ring.length < 4) continue;
    const points = ring.map(position => mapPoint(position));
    let twiceArea = 0, cx = 0, cy = 0;
    for (let i=0;i<points.length-1;i++) {
      const [x1,y1]=points[i], [x2,y2]=points[i+1], cross=x1*y2-x2*y1;
      twiceArea+=cross; cx+=(x1+x2)*cross; cy+=(y1+y2)*cross;
    }
    const area=Math.abs(twiceArea/2);
    if (area>bestArea && Math.abs(twiceArea)>1e-10) {
      bestArea=area; best=[cx/(3*twiceArea),cy/(3*twiceArea)];
    }
  }
  return best;
}
function historicalName(properties: Record<string, unknown>): string {
  return text(properties.kuni68) || text(properties.kuni) || '名稱未標示';
}
function modernName(properties: Record<string, unknown>): string {
  const pref=PREFECTURES.find(item=>item.code===text(properties.code));
  return pref?.zh || text(properties.name).replace(/県$/,'縣').replace(/府$/,'府').replace(/都$/,'都') || '都道府縣';
}
function prefectureLabelMarkup(prefCode: string): string {
  const pref=PREFECTURES.find(item=>item.code===prefCode);
  const label=PREFECTURE_LABELS[prefCode];
  if(!pref||!label)return '';
  return `<text class="hm-overlay-label hm-current-label" data-name="${esc(pref.zh)}" data-code="${pref.code}" x="${label.x}" y="${label.y}" font-size="${PREFECTURE_LABEL_FONT}" text-anchor="middle" dominant-baseline="central">${esc(pref.zh)}</text>`;
}
function featureMarkup(feature: AreaFeature, index: number, layer: 'old'|'domain'): string {
  const p=feature.properties??{};
  const name=layer==='old'?historicalName(p):text(p.name,'藩名未標示');
  const group=GROUPS[text(p.g)]??'未分類';
  const d=pathForGeometry(feature.geometry);
  const [x,y]=centerOf(feature.geometry);
  const label=layer==='old'?name:text(p.name);
  const historicColor=keyColor(text(p.kuni68)||text(p.kuni));
  const fill=layer==='old'?historicColor:'none';
  const stroke=layer==='old'?'':' stroke="'+keyColor(text(p.g))+'" stroke-width="1.4" stroke-linejoin="round"';
  return `<path class="hm-${layer}-boundary" data-name="${esc(name)}" data-index="${index}" d="${d}" fill="${fill}" fill-opacity="${layer==='old'?'1':'0'}"${stroke} vector-effect="non-scaling-stroke"><title>${esc(layer==='old'?`${name}・1868 舊國資料切片`:`${name}・早 1868 年藩領分組：${group}（非全日本完整藩界）`)}</title></path>${label?`<text class="hm-overlay-label hm-${layer}-label" data-name="${esc(label)}" data-index="${index}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle">${esc(label)}</text>`:''}`;
}
function prefectureShape(prefCode: string): string {
  const pref=PREFECTURES.find(item=>item.code===prefCode)!;
  const shape=PREF_GEOMETRY[pref.code];
  return `<g class="hm-prefecture" data-code="${pref.code}" role="button" tabindex="0" aria-label="${esc(pref.zh)}"><path class="hm-pref-shape" d="${shape.d}" fill="#d3ded5" clip-rule="evenodd" vector-effect="non-scaling-stroke"><title>${esc(pref.zh)}・47 縣拼圖中性底形</title></path></g>`;
}
function yearText(year: number): string { return `${year} 年`; }
function svgElement<T extends SVGElement>(tag: string, attrs: Record<string,string> = {}): T {
  const element=document.createElementNS(svgNS,tag) as T;
  for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
  return element;
}

export function mountHistory(root: HTMLElement): void {
  mounted.get(root)?.();
  root.innerHTML = `<section class="hm-page" aria-labelledby="hm-title">
    <header class="hm-heading"><div><p class="hm-kicker">從舊國到都道府縣</p><h1 id="hm-title">日本歷史疆界地圖</h1></div></header>
    <div class="hm-workspace">
      <div class="hm-map-column">
        <div class="wh-map-frame hm-map-frame"><svg class="hm-svg" id="hm-interactive-map" role="region" aria-label="日本歷史疆界互動地圖" viewBox="0 0 ${MAP_FRAME.width} ${MAP_FRAME.height}">
          <defs><clipPath id="hm-mainland-clip" clipPathUnits="userSpaceOnUse">${MAINLAND_CLIP}</clipPath>${PREFECTURE_CLIPS}<clipPath id="hm-okinawa-inset-clip" clipPathUnits="userSpaceOnUse"><path d="${PREF_GEOMETRY['47'].d}" clip-rule="evenodd"/></clipPath></defs>
          <g class="hm-world"><rect class="hm-inset" x="470" y="565" width="186" height="111" rx="4"/><path class="hm-land-underlay" d="${PREF_COASTLINE}" fill="#d3ded5" fill-rule="evenodd" stroke="none" pointer-events="none" aria-hidden="true"/>${PREFECTURES.map(pref=>prefectureShape(pref.code)).join('')}
            <g class="hm-old-layer" aria-hidden="true"><g class="hm-old-shapes" clip-path="url(#hm-mainland-clip)"><g class="hm-old-underlays" pointer-events="none">${HISTORY_LAND_UNDERLAYS.map(item=>`<path d="${item.d}" fill="${keyColor(item.name)}" fill-rule="evenodd" stroke="none"/>`).join('')}</g></g><g class="hm-old-borders" clip-path="url(#hm-mainland-clip)"></g><g class="hm-old-names"></g></g>
            <g class="hm-domain-layer" aria-hidden="true"><g class="hm-domain-shapes" clip-path="url(#hm-mainland-clip)"></g><g class="hm-domain-names"></g></g>
            <g class="hm-current-layer" aria-hidden="true"><g class="hm-current-shapes" clip-path="url(#hm-mainland-clip)"><g class="hm-current-underlays" pointer-events="none">${PREFECTURES.filter(pref=>pref.code!=='47').map(pref=>`<path d="${PREF_GEOMETRY[pref.code].d}" fill="${pref.code==='01'?'#82b58e':PREFECTURE_PALETTE[PREF_GEOMETRY[pref.code].color]}" fill-rule="evenodd" stroke="none"/>`).join('')}</g></g><g class="hm-current-borders" clip-path="url(#hm-mainland-clip)"></g><g class="hm-current-names"></g></g>
            <g class="hm-current-okinawa-layer" aria-hidden="true"><g class="hm-current-okinawa-shapes" clip-path="url(#hm-okinawa-inset-clip)"><path class="hm-current-okinawa-underlay" d="${PREF_GEOMETRY['47'].d}" fill="${PREFECTURE_PALETTE[PREF_GEOMETRY['47'].color]}" fill-rule="evenodd" stroke="none" pointer-events="none"/></g><g class="hm-current-okinawa-names"></g></g>
            <path class="hm-coastline" d="${PREF_COASTLINE}" vector-effect="non-scaling-stroke" aria-hidden="true"/>
          </g>
        </svg>
          <div class="hm-zoom-controls" role="group" aria-label="地圖縮放"><button type="button" class="hm-zoom-in" aria-label="放大地圖" title="放大">+</button><button type="button" class="hm-zoom-out" aria-label="縮小地圖" title="縮小">−</button></div>
          <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="hm-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0v-5h5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button>
          <section class="hm-timeline" aria-label="地圖時間軸">
            <div class="hm-year-buttons" role="group" aria-label="年份與沿革事件">
              <button type="button" data-year="1868" aria-label="1868・舊國" aria-pressed="true"><strong>1868</strong><span>舊國</span></button>
              <button type="button" data-year="1871" aria-label="1871 廢藩置縣" aria-pressed="false"><strong>1871</strong><span>廢藩置縣</span></button>
              <button type="button" data-year="1876" aria-label="1876 過渡預覽" aria-pressed="false"><strong>1876</strong><span>過渡預覽</span></button>
              <button type="button" data-year="2019" aria-label="2019・都道府縣" aria-pressed="false"><strong>2019</strong><span>都道府縣</span></button>
            </div>
            <label class="hm-range-label" for="hm-year-range"><span>拖動時間軸</span><output class="hm-year-output" for="hm-year-range">1868 年</output></label>
            <input class="hm-year-range" id="hm-year-range" type="range" min="1868" max="2019" step="1" value="1868" aria-label="拖動選擇地圖轉場年份">
          </section>
        </div>
        <p class="hm-timeline-status" role="status" aria-live="polite"></p>
        <div class="hm-layer-controls" role="group" aria-label="地圖圖層切換">
          <label><input type="checkbox" data-old-layer checked> 1868 舊國圖層（色塊／界線／地名）</label>
          <label><input type="checkbox" data-current-layer checked> 2019 縣域圖層（色塊／界線／地名）</label>
          <label><input type="checkbox" data-label-layer checked> 地名標籤</label>
          <label><input type="checkbox" data-domain-layer> 1868 藩領分組示意</label>
        </div>
        <div class="hm-legend" aria-label="地圖顏色圖例"><span><i style="--swatch:#d97842"></i>1868 舊國色塊與界線</span><span><i style="--swatch:#a6cdb2"></i>2019 都道府縣色塊與界線</span></div>
      </div>
      <aside class="hm-reading" aria-label="地圖資料來源">
        <details class="hm-sources"><summary>資料來源與授權</summary>
          <p>47 縣色塊及縣形沿用本站既有位置圖，幾何來自 <a href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/" target="_blank" rel="noopener noreferrer">Natural Earth 5.1.1</a>，採公有領域資料；本站既有幾何簡化方式與島嶼取捨見<a href="https://github.com/cw91020251212/Japan-live-camera/blob/main/atlas/docs/prefecture-geometry.md" target="_blank" rel="noopener noreferrer">製圖說明</a>。海岸外框使用這套簡化縣圖；舊國及 2019 縣域來自不同來源，海岸接合處可能有細小偏差。沿岸缺口以鄰近色塊補色，僅供視覺銜接，並非新增疆界資料。</p>
          <p>舊國與早 1868 年藩領資料來自 <a href="https://www.historyomakase.com/en/sources/" target="_blank" rel="noopener noreferrer">History Omakase 資料來源說明</a>，使用本田健一幕末期近世村領域及農林水產省 2015 年農業集落界復原；衍生 GeoJSON 依 <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a> 提供。顯示時依來源的 1868 舊國名稱合併陸奧與出羽的同名分割地物（修復無效多邊形後合併），去除同國內的分割線。舊國幾何為後期歷史重建，不是古代測量界線。藩領檔以群組呈現，並非全數藩界。</p>
          <p>2019 都道府縣界採用本站既有的 MLIT N03 GeoJSON，資料日期為 2019-01-01，來源授權 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>；署名：「國土數值情報（行政區域資料）」（國土交通省、2019年1月1日時點）を加工して作成。中間派生署名：<a href="https://github.com/piuccio/open-data-jp-prefectures-geojson/tree/513fb852832c99470e16b95a30ddd68bf3469dc0" target="_blank" rel="noopener noreferrer">Prefecture dissolve: © 2019 Fabio Crisci, open-data-jp-prefectures-geojson, MIT</a>；<a href="https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/LICENSE" target="_blank" rel="noopener noreferrer">MIT 授權聲明</a>。<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer">MLIT N03-2019 官方資料頁</a>。</p>
          <p>廢藩置縣初設 3 府 302 縣參考<a href="https://www.archives.go.jp/ayumi/kobetsu/m04_1871_04.html" target="_blank" rel="noopener noreferrer">國立公文書館</a>。Geoshape 的 1889 切片目前只含栃木、群馬兩縣，因此沒有拿來代表全國疆界。</p>
        </details>
      </aside>
    </div>
  </section>`;

  const get = <T extends Element>(selector: string): T => root.querySelector<T>(selector)!;
  const svg=get<SVGSVGElement>('#hm-interactive-map'), world=get<SVGGElement>('.hm-world');
  const frame=get<HTMLElement>('.hm-map-frame'), fullscreen=get<HTMLButtonElement>('.wh-fullscreen');
  const range=get<HTMLInputElement>('.hm-year-range'), output=get<HTMLOutputElement>('.hm-year-output');
  const status=get<HTMLElement>('.hm-timeline-status');
  const oldToggle=get<HTMLInputElement>('[data-old-layer]'), currentToggle=get<HTMLInputElement>('[data-current-layer]');
  const labelToggle=get<HTMLInputElement>('[data-label-layer]'), domainToggle=get<HTMLInputElement>('[data-domain-layer]');
  const oldGroup=get<SVGGElement>('.hm-old-layer'), domainGroup=get<SVGGElement>('.hm-domain-layer');
  const currentGroup=get<SVGGElement>('.hm-current-layer'), currentOkinawaGroup=get<SVGGElement>('.hm-current-okinawa-layer');
  const oldShapes=get<SVGGElement>('.hm-old-shapes'),oldBorders=get<SVGGElement>('.hm-old-borders'),oldNames=get<SVGGElement>('.hm-old-names');
  const domainShapes=get<SVGGElement>('.hm-domain-shapes'),domainNames=get<SVGGElement>('.hm-domain-names');
  const currentShapes=get<SVGGElement>('.hm-current-shapes'),currentBorders=get<SVGGElement>('.hm-current-borders'),currentNames=get<SVGGElement>('.hm-current-names');
  const currentOkinawaShapes=get<SVGGElement>('.hm-current-okinawa-shapes'),currentOkinawaNames=get<SVGGElement>('.hm-current-okinawa-names');
  const yearButtons=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year]'));
  const oldLabels:SVGTextElement[]=[],domainLabels:SVGTextElement[]=[],currentLabels:SVGTextElement[]=[];
  const controller=new AbortController();
  let year=1868, currentReady=false, currentFailed=false, domainLoading=false, domainReady=false;
  let oldReady=false, oldFailed=false, width=0,height=0,minK=0,layoutFrame=0;
  let paintFrame=0, pendingView:AtlasView|null=null;
  const viewport=bindAtlasViewport(svg,{onChange:paint,onCommit:next=>{
    if(paintFrame){window.cancelAnimationFrame(paintFrame);paintFrame=0;pendingView=null;draw(next);}
    else updateLabels(next.k);
  }});

  function draw(next:AtlasView):void {
    const tx=width/2-next.cx*next.k,ty=height/2-next.cy*next.k;
    world.setAttribute('transform',`matrix(${next.k} 0 0 ${next.k} ${tx} ${ty})`);
    // Counter-scale names on every painted frame, not just when a gesture ends.
    updateLabels(next.k);
  }
  function paint(next:AtlasView,continuous=false):void {
    if(!continuous){
      if(paintFrame)window.cancelAnimationFrame(paintFrame);
      paintFrame=0;pendingView=null;draw(next);return;
    }
    pendingView=next;
    if(!paintFrame)paintFrame=window.requestAnimationFrame(()=>{
      paintFrame=0;const latest=pendingView;pendingView=null;if(latest)draw(latest);
    });
  }
  function scheduleLayout(force=false):void {
    if(layoutFrame)window.cancelAnimationFrame(layoutFrame);
    layoutFrame=window.requestAnimationFrame(()=>{layoutFrame=0;layout(force);});
  }
  function layout(force=false):void {
    const rect=svg.getBoundingClientRect();
    const w=Math.round(rect.width)||375,h=Math.round(rect.height)||450;
    if(!force&&w===width&&h===height)return;
    const first=width===0,oldMin=minK,previous=viewport.getView();
    width=w;height=h;minK=Math.min((w-24)/MAP_FRAME.width,(h-24)/MAP_FRAME.height);
    const nextMin=Math.max(0.12,minK);
    viewport.setFrame(w,h,nextMin,Math.max(20,nextMin*48));
    if(first)viewport.setView({k:nextMin,cx:MAP_FRAME.width/2,cy:MAP_FRAME.height/2});
    else viewport.setView({k:previous.k/Math.max(oldMin,0.001)*nextMin,cx:previous.cx,cy:previous.cy});
    updateLabels();
  }
  function blend():number{return Math.max(0,Math.min(1,(year-1868)/(2019-1868)));}
  function updateLabels(k=viewport.getView().k):void {
    const zoom=k/Math.max(minK,0.001);
    const amount=blend(),oldEra=amount<0.5;
    const showOld=oldReady&&oldToggle.checked&&oldEra;
    const showCurrent=currentReady&&currentToggle.checked&&!oldEra;
    const showDomains=domainReady&&domainToggle.checked&&oldEra;
    // Every place name shares the same horizontal screen size. Hide collisions
    // at national scale and progressively admit them as the reader zooms in.
    const labels=[...oldLabels,...domainLabels,...currentLabels];
    const eligible=labels.filter(label=>{
      if(!labelToggle.checked)return false;
      if(label.classList.contains('hm-current-label'))return showCurrent;
      if(label.classList.contains('hm-domain-label'))return showDomains&&zoom>=2.2;
      return showOld;
    });
    const keyOf=(label:SVGTextElement)=>label.classList.contains('hm-current-label')?`c-${label.dataset.code}`:`${label.classList.contains('hm-domain-label')?'d':'o'}-${label.dataset.index}`;
    const boxes=eligible.map(label=>{
      const x=Number(label.getAttribute('x'))*k,y=Number(label.getAttribute('y'))*k;
      const w=Array.from(label.textContent||'').length*PREFECTURE_LABEL_FONT*1.25;
      return {code:keyOf(label),left:x-w/2,top:y-PREFECTURE_LABEL_FONT*.72,right:x+w/2,bottom:y+PREFECTURE_LABEL_FONT*.72};
    });
    const visible=visibleMapLabels(boxes,null);
    for(const label of labels){
      label.style.fontSize=`${PREFECTURE_LABEL_FONT/k}px`;label.style.strokeWidth=`${1.7/k}px`;
      label.style.display=visible.has(keyOf(label))?'':'none';
    }
  }
  function updateBlend():void {
    const amount=blend();
    oldGroup.style.opacity=String(oldToggle.checked&&amount<1?1-amount:0);
    currentGroup.style.opacity=String(currentToggle.checked?amount:0);
    currentOkinawaGroup.style.opacity=String(currentToggle.checked?amount:0);
    domainGroup.style.opacity=String(domainToggle.checked?Math.max(0,1-amount*2):0);
    oldGroup.style.display=oldReady&&oldToggle.checked&&amount<1?'':'none';
    currentGroup.style.display=currentReady&&currentToggle.checked&&amount>0?'':'none';
    currentOkinawaGroup.style.display=currentReady&&currentToggle.checked&&amount>0?'':'none';
    domainGroup.style.display=domainReady&&domainToggle.checked&&amount<0.5?'':'none';
    updateLabels();
  }
  function eventText(value:number):string {
    if(value===1871)return '1871 年廢藩置縣。地圖為兩個資料切片之間的視覺過場，非該年精確疆界。';
    if(value===1876)return '1876 年：地圖為兩個資料切片之間的視覺過場，非該年精確疆界。';
    if(value===1868)return oldFailed?'1868 年舊國資料暫時無法載入。':'';
    if(value===2019)return currentFailed?'2019 縣界資料暫時無法載入，請稍後重新整理。':currentReady?'2019 年 MLIT 都道府縣切片：填色、單次繪製界線與地名顯示各縣域。':'正在載入 2019 年都道府縣資料…';
    return '目前是 1868 與 2019 兩個資料切片之間的淡入淡出預覽；此年份沒有獨立的全國疆界圖層。';
  }
  function updateYear(value:number):void {
    year=Math.max(1868,Math.min(2019,value));
    range.value=String(year);output.value=yearText(year);output.textContent=yearText(year);
    yearButtons.forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.year)===year)));
    status.textContent=eventText(year);
    updateBlend();
  }
  range.addEventListener('input',()=>updateYear(Number(range.value)));
  yearButtons.forEach(button=>button.addEventListener('click',()=>updateYear(Number(button.dataset.year))));
  oldToggle.addEventListener('change',updateBlend);currentToggle.addEventListener('change',updateBlend);
  labelToggle.addEventListener('change',()=>updateLabels());
  domainToggle.addEventListener('change',()=>{
    updateBlend();
    if(domainToggle.checked&&!domainReady&&!domainLoading)void loadDomains();
  });
  get<HTMLButtonElement>('.hm-zoom-in').addEventListener('click',()=>viewport.zoomBy(1.35));
  get<HTMLButtonElement>('.hm-zoom-out').addEventListener('click',()=>viewport.zoomBy(1/1.35));
  root.querySelectorAll<SVGGElement>('.hm-prefecture').forEach(group=>{
    group.addEventListener('click',()=>{const pref=PREFECTURES.find(item=>item.code===group.dataset.code);if(pref)status.textContent=`都道府縣：${pref.zh}。`;} );
    group.addEventListener('keydown',event=>{if((event as KeyboardEvent).key==='Enter'||(event as KeyboardEvent).key===' '){event.preventDefault();group.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
  });

  async function loadCurrent():Promise<void>{
    try {
      const [features,borders]=await Promise.all([
        Promise.all(PREFECTURES.map(async pref=>{
          const feature=await fetchJson<AreaFeature>(`${BASE}prefecture-boundaries/${pref.code}.json`,controller.signal);
          if(feature.type!=='Feature'||feature.properties?.code!==pref.code||!feature.geometry)throw new Error(`Invalid prefecture boundary ${pref.code}`);
          return feature;
        })),
        fetchJson<LineCollection>(`${BASE}prefecture-boundaries/internal-borders.geojson`,controller.signal),
      ]);
      if(!validLineCollection(borders))throw new Error('Invalid 2019 prefecture internal border GeoJSON');
      if(controller.signal.aborted)return;
      for(const feature of features){
        const code=text(feature.properties?.code),d=pathForGeometry(feature.geometry,code==='47');
        const fill=code==='01'?'#82b58e':PREFECTURE_PALETTE[PREF_GEOMETRY[code].color];
        const path=svgElement<SVGPathElement>('path',{class:'hm-current-boundary','data-code':code,d,fill,'fill-opacity':'1','vector-effect':'non-scaling-stroke'});
        const name=modernName(feature.properties??{});path.append(svgElement<SVGTitleElement>('title'));path.querySelector('title')!.textContent=`${name}・MLIT N03 2019`;
        const labelWrapper=document.createElementNS(svgNS,'g');labelWrapper.innerHTML=prefectureLabelMarkup(code);
        const label=labelWrapper.querySelector<SVGTextElement>('.hm-current-label');
        (code==='47'?currentOkinawaShapes:currentShapes).append(path);
        if(label){(code==='47'?currentOkinawaNames:currentNames).append(label);currentLabels.push(label);}
      }
      const currentLinePath=svgElement<SVGPathElement>('path',{class:'hm-boundary-network hm-current-boundaries',d:borders.features.map(feature=>pathForLineGeometry(feature.geometry)).join(''),fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'});
      currentBorders.append(currentLinePath);
      currentReady=true;updateYear(year);
    }catch(error){
      if(controller.signal.aborted)return;currentFailed=true;console.error('Historical map modern boundary data failed',error);updateYear(year);
    }
  }
  async function loadDomains():Promise<void>{
    domainLoading=true;
    try{
      const data=await fetchJson<AreaCollection>(`${BASE}history-data/domains-1868.geojson`,controller.signal);
      if(!validCollection(data))throw new Error('Invalid 1868 domains GeoJSON');
      if(controller.signal.aborted)return;
      data.features.forEach((feature,index)=>{
        const wrapper=document.createElementNS(svgNS,'g');wrapper.innerHTML=featureMarkup(feature,index,'domain');
        const boundary=wrapper.querySelector<SVGPathElement>('.hm-domain-boundary');if(boundary)domainShapes.append(boundary);
        const label=wrapper.querySelector<SVGTextElement>('.hm-domain-label');if(label){domainNames.append(label);domainLabels.push(label);}
      });
      domainReady=true;updateBlend();
    }catch(error){
      if(!controller.signal.aborted){domainToggle.checked=false;status.textContent='1868 藩領示意圖層暫時無法載入。';console.error('Historical map domains data failed',error);}
    }finally{domainLoading=false;}
  }
  async function loadOld():Promise<void>{
    try{
      const [data,borders]=await Promise.all([
        fetchJson<AreaCollection>(`${BASE}history-data/provinces-1868-dissolved.geojson`,controller.signal),
        fetchJson<LineCollection>(`${BASE}history-data/provinces-1868-internal-borders.geojson`,controller.signal),
      ]);
      if(!validCollection(data))throw new Error('Invalid 1868 province GeoJSON');
      if(!validLineCollection(borders))throw new Error('Invalid 1868 province internal border GeoJSON');
      if(controller.signal.aborted)return;
      data.features.forEach((feature,index)=>{
        const wrapper=document.createElementNS(svgNS,'g');wrapper.innerHTML=featureMarkup(feature,index,'old');
        const boundary=wrapper.querySelector<SVGPathElement>('.hm-old-boundary');if(boundary)oldShapes.append(boundary);
        const label=wrapper.querySelector<SVGTextElement>('.hm-old-label');if(label){oldNames.append(label);oldLabels.push(label);}
      });
      const oldLinePath=svgElement<SVGPathElement>('path',{class:'hm-boundary-network hm-old-boundaries',d:borders.features.map(feature=>pathForLineGeometry(feature.geometry)).join(''),fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'});
      oldBorders.append(oldLinePath);
      oldReady=true;updateYear(year);
    }catch(error){
      if(!controller.signal.aborted){oldFailed=true;status.textContent='1868 年舊國疆界資料暫時無法載入。';console.error('Historical map old province data failed',error);updateYear(year);}
    }
  }

  const stopFullscreen=bindAtlasFullscreen(frame,fullscreen,()=>scheduleLayout(true),()=>{});
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>scheduleLayout()):undefined;
  const onWindowResize=()=>scheduleLayout();
  resize?.observe(svg);window.addEventListener('resize',onWindowResize);
  const cleanup=()=>{controller.abort();stopFullscreen();resize?.disconnect();viewport.destroy();window.removeEventListener('resize',onWindowResize);if(layoutFrame)window.cancelAnimationFrame(layoutFrame);if(paintFrame)window.cancelAnimationFrame(paintFrame);};
  mounted.set(root,cleanup);
  layout(true);updateYear(year);void loadOld();void loadCurrent();
}
