import type {Feature, FeatureCollection, LineString, MultiLineString, MultiPolygon, Polygon} from 'geojson';
import {PREFECTURES, REGIONS} from './regions';
import {PREF_GEOMETRY, MAP_FRAME, PREF_COASTLINE, PREF_INTERNAL_BOUNDARIES} from './prefecture-map-geometry';
import {HISTORY_LAND_UNDERLAYS} from './history-land-underlay';
import {PREFECTURE_LABELS} from './prefecture-labels';
import {PREFECTURE_LABEL_FONT,visibleMapLabels} from './map-label-layout';
import {bindAtlasViewport, type AtlasView} from './atlas-viewport';
import {escapeHtml as esc} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {atlasPointFromGeo, bindUserLocation} from './user-location-core';
import './heritage-fullscreen.css';
import './history-map.css';

type AreaGeometry = Polygon | MultiPolygon;
type AreaFeature = Feature<AreaGeometry, Record<string, unknown>>;
type AreaCollection = FeatureCollection<AreaGeometry, Record<string, unknown>>;
type LineGeometry = LineString | MultiLineString;
type LineFeature = Feature<LineGeometry, Record<string, unknown>>;
type LineCollection = FeatureCollection<LineGeometry, Record<string, unknown>>;
type XY = [number, number];
type MapBounds = {minX:number;minY:number;maxX:number;maxY:number};
type HistoryManifest = {version:string;updatedAt:string;scope:string;files:number;bytes:number;features:Record<string,number>};

const BASE = import.meta.env.BASE_URL;
const SLICES=[
  {key:'bakumatsu',label:'幕末六十八國',short:'幕末',sub:'68國',date:'幕末',file:'provinces-1868-dissolved.geojson'},
  {key:'1868',label:'1868',short:'1868',sub:'部分',date:'1868',file:'provinces-1868.geojson'},
  {key:'1920',label:'1920',short:'1920',sub:'全國',date:'1920-01-01',file:'prefectures-1920.geojson'},
  {key:'1950',label:'1950',short:'1950',sub:'全國',date:'1950-10-01',file:'prefectures-1950.geojson'},
  {key:'2000',label:'2000',short:'2000',sub:'全國',date:'2000-10-01',file:'prefectures-2000.geojson'},
  {key:'2019',label:'2019',short:'2019',sub:'全國',date:'2019-01-01',file:''},
] as const;
const PALETTES:Record<string,string[]>={
  1920:['#cf855e','#edc77f','#87a9a0','#bb8d9f'],
  1950:['#668ea8','#9bbd75','#d9a35b','#b27683'],
  2000:['#927bb4','#61a99d','#e6a56c','#7295c4'],
};
// This is the exact palette and 47-piece geometry used by the existing prefecture atlas.
const PREFECTURE_PALETTE = ['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
const HISTORY_PALETTE = ['#d97842','#527ea7','#6b965c','#ab6e9b','#d0a633','#3d8c83','#bf5960','#7667b2','#8b7b55','#4f8795'];
const GROUPS: Record<string,string> = {
  alliance:'同盟分組', aizu:'會津', bakufu:'幕府', choshu:'長州', hizen:'肥前',
  other:'其他', satsuma:'薩摩', shonai:'庄內', tosa:'土佐',
};
type RoadGroup={key:string,label:string,subtitle:string,kuni:string[],members:string,color:string,anchor:[number,number],source:string,sourceTitle:string};
const ROAD_GROUPS:RoadGroup[]=[
 {key:'kinai',label:'五畿',subtitle:'畿內五國',kuni:['山城','大和','河内','和泉','摂津'],members:'山城國、大和國、河內國、和泉國、攝津國',color:'#d97842',anchor:[135.5,34.95],source:'https://d-museum.kokugakuin.ac.jp/jinja/stateindex/',sourceTitle:'國學院大學數位博物館'},
 {key:'tokaido',label:'東海道',subtitle:'15國',kuni:['伊賀','伊勢','志摩','尾張','三河','遠江','駿河','伊豆','甲斐','相模','武蔵','安房','上総','下総','常陸'],members:'伊賀、伊勢、志摩、尾張、三河、遠江、駿河、伊豆、甲斐、相模、武藏、安房、上總、下總、常陸',color:'#527ea7',anchor:[139.1,35.55],source:'https://sitereports.nabunken.go.jp/files/attach/50/50392/130385_1_%E7%AC%AC22%E5%9B%9E%E6%8E%9B%E5%B7%9D%E8%80%83%E5%8F%A4%E5%B1%95.pdf',sourceTitle:'掛川市考古展（奈良文化財研究所收錄）'},
 {key:'tosando',label:'東山道',subtitle:'8國',kuni:['近江','美濃','飛騨','信濃','上野','下野','陸奥','出羽'],members:'近江、美濃、飛驒、信濃、上野、下野、陸奧、出羽',color:'#6b965c',anchor:[138.35,37.55],source:'https://www2.kokugakuin.ac.jp/frontier/publication/h14-uno.html',sourceTitle:'國學院大學：古代東山道'},
 {key:'hokurikudo',label:'北陸道',subtitle:'7國',kuni:['若狭','越前','加賀','能登','越中','越後','佐渡'],members:'若狹、越前、加賀、能登、越中、越後、佐渡',color:'#ab6e9b',anchor:[136.65,38.95],source:'https://www.hrr.mlit.go.jp/library/hokuriku2003/s1/1-02/01kodai/01kodai.html',sourceTitle:'國土交通省北陸地方整備局'},
 {key:'sanyindo',label:'山陰道',subtitle:'8國',kuni:['丹波','丹後','但馬','因幡','伯耆','出雲','石見','隠岐'],members:'丹波、丹後、但馬、因幡、伯耆、出雲、石見、隱岐',color:'#d0a633',anchor:[133.15,36.55],source:'https://www.izm.ed.jp/tenpu/news/news54.pdf',sourceTitle:'島根縣立古代出雲歷史博物館'},
 {key:'sanyodo',label:'山陽道',subtitle:'8國',kuni:['播磨','美作','備前','備中','備後','安芸','周防','長門'],members:'播磨、美作、備前、備中、備後、安藝、周防、長門',color:'#3d8c83',anchor:[132.0,35.05],source:'https://kotobank.jp/word/%E5%B1%B1%E9%99%BD%E9%81%93-71575',sourceTitle:'Kotobank百科辭典'},
 {key:'nankaido',label:'南海道',subtitle:'6國',kuni:['紀伊','淡路','阿波','讃岐','伊予','土佐'],members:'紀伊、淡路、阿波、讚岐、伊予、土佐',color:'#bf5960',anchor:[134.15,33.45],source:'https://kotobank.jp/word/%E5%8D%97%E6%B5%B7%E9%81%93-108731',sourceTitle:'Kotobank歷史地名大系'},
 {key:'saikaido',label:'西海道',subtitle:'9國＋2島',kuni:['筑前','筑後','豊前','豊後','肥前','肥後','日向','大隅','薩摩','壱岐','対馬'],members:'筑前、筑後、豐前、豐後、肥前、肥後、日向、大隅、薩摩、壹岐、對馬',color:'#7667b2',anchor:[130.5,33.35],source:'https://kotobank.jp/word/%E8%A5%BF%E6%B5%B7%E9%81%93-67730',sourceTitle:'Kotobank日本歷史地名大系'},
];
const ROAD_BY_KUNI=new Map<string,RoadGroup>(ROAD_GROUPS.flatMap(group=>group.kuni.map(name=>[name,group] as [string,RoadGroup])));
function historicFill(kuni:string):string{return ROAD_BY_KUNI.get(kuni)?.color||keyColor(kuni);}
const GRADIENT_COLORS=[...new Set(['#d3ded5','#82b58e','#d7653e',...HISTORY_PALETTE,...PREFECTURE_PALETTE,...Object.values(PALETTES).flat(),...ROAD_GROUPS.map(group=>group.color)])];
function gradientId(color:string):string{return `hm-gradient-${color.slice(1)}`;}
function gradientFill(color:string):string{return `url(#${gradientId(color)})`;}
function tintColor(color:string,lighten:boolean):string{
  const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
  return `#${channels.map(value=>Math.round(value+(lighten?255-value:-value)*.22).toString(16).padStart(2,'0')).join('')}`;
}
function historyGradientDefinitions():string{
  return GRADIENT_COLORS.map(color=>`<linearGradient id="${gradientId(color)}" x1="0%" y1="100%" x2="100%" y2="0%" color-interpolation="sRGB"><stop offset="0%" stop-color="${tintColor(color,false)}"/><stop offset="100%" stop-color="${tintColor(color,true)}"/></linearGradient>`).join('');
}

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

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}
function fetchJson<T>(url: string, signal: AbortSignal, noStore = false): Promise<T> {
  return fetch(url, noStore ? {signal, cache: 'no-store'} : {signal}).then(async response => {
    if (!response.ok) throw new Error(`資料載入失敗：${response.status}`);
    return response.json() as Promise<T>;
  });
}
async function clearHistoryCaches(): Promise<void> {
  try {
    if (typeof window === 'undefined' || !('caches' in window) || !window.caches) return;
    const names = await window.caches.keys();
    await Promise.all(names.map(async name => {
      const cache = await window.caches.open(name);
      const requests = await cache.keys();
      await Promise.all(requests
        .filter(request => /\/(?:history-data|prefecture-boundaries)\//.test(request.url))
        .map(request => cache.delete(request)));
    }));
  } catch {
    // CacheStorage may be unavailable or restricted in private/test contexts.
  }
}
function validCollection(value: unknown): value is AreaCollection {
  const data = value as AreaCollection | null;
  return !!data && data.type === 'FeatureCollection' && Array.isArray(data.features) && data.features.length > 0;
}
function validManifest(value: unknown): value is HistoryManifest {
  const manifest=value as HistoryManifest|null;
  return !!manifest && typeof manifest.version==='string' && manifest.version.length>0 &&
    typeof manifest.updatedAt==='string' && Number.isFinite(Date.parse(manifest.updatedAt)) &&
    typeof manifest.scope==='string' && manifest.scope.length>0 &&
    Number.isInteger(manifest.files) && manifest.files>0 && Number.isInteger(manifest.bytes) && manifest.bytes>0;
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
function boundsForGeometry(geometry: AreaGeometry): MapBounds {
  const bounds:MapBounds={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
  const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  for(const polygon of polygons)for(const ring of polygon)for(const position of ring){
    const[x,y]=mapPoint(position);
    bounds.minX=Math.min(bounds.minX,x);bounds.minY=Math.min(bounds.minY,y);
    bounds.maxX=Math.max(bounds.maxX,x);bounds.maxY=Math.max(bounds.maxY,y);
  }
  return bounds;
}
function simplifyProjected(points: XY[], epsilon = 0.18): XY[] {
  const n = points.length;
  if (n <= 6) return points;
  let minXi = 0, maxXi = 0, minYi = 0, maxYi = 0;
  for (let i = 1; i < n; i++) {
    if (points[i][0] < points[minXi][0]) minXi = i;
    if (points[i][0] > points[maxXi][0]) maxXi = i;
    if (points[i][1] < points[minYi][1]) minYi = i;
    if (points[i][1] > points[maxYi][1]) maxYi = i;
  }
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  keep[minXi] = 1;
  keep[maxXi] = 1;
  keep[minYi] = 1;
  keep[maxYi] = 1;
  const anchors = [0, n - 1, minXi, maxXi, minYi, maxYi].sort((a, b) => a - b);
  const epsSq = epsilon * epsilon;
  const stack: Array<[number, number]> = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    if (anchors[i + 1] - anchors[i] > 1) stack.push([anchors[i], anchors[i + 1]]);
  }
  while (stack.length) {
    const [start, end] = stack.pop()!;
    const [ax, ay] = points[start], [bx, by] = points[end];
    const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
    let maxDistSq = -1, maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const px = points[i][0] - ax, py = points[i][1] - ay;
      let distSq: number;
      if (lenSq === 0) {
        distSq = px * px + py * py;
      } else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
        const cx = px - t * dx, cy = py - t * dy;
        distSq = cx * cx + cy * cy;
      }
      if (distSq > maxDistSq) { maxDistSq = distSq; maxIdx = i; }
    }
    if (maxDistSq > epsSq && maxIdx !== -1) {
      keep[maxIdx] = 1;
      if (maxIdx - start > 1) stack.push([start, maxIdx]);
      if (end - maxIdx > 1) stack.push([maxIdx, end]);
    }
  }
  const out: XY[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i]);
  return out;
}
function pathForGeometry(geometry: AreaGeometry, inset = false): string {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let d = '';
  for (const polygon of polygons) for (const ring of polygon) {
    if (!ring.length) continue;
    const points = simplifyProjected(ring.map(position => mapPoint(position, inset)), 0.18);
    d += `M${points.map(([x,y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}Z`;
  }
  return d;
}
function pathForLineGeometry(geometry: LineGeometry, inset = false): string {
  const lines=geometry.type==='LineString'?[geometry.coordinates]:geometry.coordinates;
  return lines.map(line=>{
    const points=simplifyProjected(line.map(position=>mapPoint(position,inset)), 0.35);
    return `M${points.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join('L')}`;
  }).join('');
}
function centerOf(geometry: AreaGeometry, inset = false): XY {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let bestArea = 0, best: XY = [340,350];
  for (const polygon of polygons) {
    const ring = polygon[0];
    if (!ring || ring.length < 4) continue;
    const points = ring.map(position => mapPoint(position, inset));
    let twiceArea = 0, cx = 0, cy = 0;
    for (let i=0;i<points.length-1;i++) {
      const [x1,y1]=points[i], [x2,y2]=points[i+1], cross=x1*y2-x2*y1;
      twiceArea+=cross; cx+=(x1+x2)*cross; cy+=(y1+y2)*cross;
    }
    const area=Math.abs(twiceArea/2);
    if (area>bestArea && Math.abs(twiceArea)>1e-10) { bestArea=area; best=[cx/(3*twiceArea),cy/(3*twiceArea)]; }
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
  const fill=layer==='old'?gradientFill(historicColor):'none';
  const stroke=layer==='old'?'':' stroke="'+keyColor(text(p.g))+'" stroke-width="1.4" stroke-linejoin="round"';
  return `<path class="hm-${layer}-boundary" data-name="${esc(name)}" data-index="${index}" d="${d}" fill="${fill}" fill-opacity="${layer==='old'?'1':'0'}"${stroke} vector-effect="non-scaling-stroke"><title>${esc(layer==='old'?`${name}・1868 舊國資料切片`:`${name}・早 1868 年藩領分組：${group}（非全日本完整藩界）`)}</title></path>${label?`<text class="hm-overlay-label hm-${layer}-label" data-name="${esc(label)}" data-index="${index}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="middle">${esc(label)}</text>`:''}`;
}
function prefectureShape(prefCode: string): string {
  const pref=PREFECTURES.find(item=>item.code===prefCode)!;
  const shape=PREF_GEOMETRY[pref.code];
  return `<g class="hm-prefecture" data-code="${pref.code}" role="button" tabindex="0" aria-label="${esc(pref.zh)}"><path class="hm-pref-shape" d="${shape.d}" fill="${gradientFill('#d3ded5')}" clip-rule="evenodd"><title>${esc(pref.zh)}・47 縣拼圖中性底形</title></path></g>`;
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
    <header class="hm-heading"><div><p class="hm-kicker">古道分區・舊國歸屬・歷史切片</p><h1 id="hm-title">日本歷史疆界與五畿七道</h1></div></header>
	    <div class="hm-workspace">
	      <div class="hm-map-column">
	        <div class="wh-map-frame hm-map-frame"><div class="hm-map-surface"><div class="atlas-map-scroll-rail atlas-map-scroll-rail-left" aria-hidden="true"></div><div class="atlas-map-scroll-rail atlas-map-scroll-rail-right" aria-hidden="true"></div><button type="button" class="atlas-user-location hm-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><svg class="hm-svg" id="hm-interactive-map" role="region" aria-label="日本歷史疆界互動地圖" viewBox="0 0 ${MAP_FRAME.width} ${MAP_FRAME.height}">
          <defs><clipPath id="hm-mainland-clip" clipPathUnits="userSpaceOnUse">${MAINLAND_CLIP}</clipPath><clipPath id="hm-okinawa-inset-clip" clipPathUnits="userSpaceOnUse"><path d="${PREF_GEOMETRY['47'].d}" clip-rule="evenodd"/></clipPath></defs>
          <g class="hm-world"><rect class="hm-inset" x="470" y="565" width="186" height="111" rx="4"/><path class="hm-land-underlay" d="${PREF_COASTLINE}" fill="${gradientFill('#d3ded5')}" fill-rule="evenodd" stroke="none" pointer-events="none" aria-hidden="true"/>${PREFECTURES.map(pref=>prefectureShape(pref.code)).join('')}
            <g class="hm-slices"><g class="hm-old-layer hm-year-slice hm-year-bakumatsu" data-slice="bakumatsu" aria-hidden="true"><g class="hm-old-shapes" clip-path="url(#hm-mainland-clip)"><g class="hm-old-underlays" pointer-events="none">${HISTORY_LAND_UNDERLAYS.map(item=>`<path data-kuni="${esc(item.name)}" d="${item.d}" fill="${gradientFill(keyColor(item.name))}" fill-rule="evenodd" stroke="none"/>`).join('')}</g></g><g class="hm-old-borders" clip-path="url(#hm-mainland-clip)"></g><g class="hm-old-names"></g></g>
            ${SLICES.filter(s=>s.key==='1868'||s.key==='1920'||s.key==='1950'||s.key==='2000').map(s=>`<g class="hm-static-layer hm-year-slice hm-static-${s.key}" data-slice="${s.key}" aria-hidden="true" style="display:none"><g class="hm-static-shapes"></g><g class="hm-static-names"></g></g>`).join('')}
            <g class="hm-domain-layer" aria-hidden="true" style="display:none"><g class="hm-domain-shapes" clip-path="url(#hm-mainland-clip)"></g><g class="hm-domain-names"></g></g>
	          <g class="hm-road-names" aria-hidden="true"></g>
            <g class="hm-current-era hm-year-slice" data-slice="2019" aria-hidden="true"><g class="hm-current-layer" aria-hidden="true" style="display:none"><g class="hm-current-shapes"><g class="hm-current-underlays" pointer-events="none">${PREFECTURES.filter(pref=>pref.code!=='47').map(pref=>`<path d="${PREF_GEOMETRY[pref.code].d}" fill="${gradientFill(pref.code==='01'?'#82b58e':PREFECTURE_PALETTE[PREF_GEOMETRY[pref.code].color])}" fill-rule="evenodd" stroke="none"/>`).join('')}</g></g><g class="hm-current-borders"></g><g class="hm-current-names"></g></g>
            <g class="hm-current-okinawa-layer" aria-hidden="true" style="display:none"><g class="hm-current-okinawa-shapes"><path class="hm-current-okinawa-underlay" d="${PREF_GEOMETRY['47'].d}" fill="${gradientFill(PREFECTURE_PALETTE[PREF_GEOMETRY['47'].color])}" fill-rule="evenodd" stroke="none" pointer-events="none"/></g><g class="hm-current-okinawa-names"></g></g>
            <path class="hm-coastline" d="${PREF_COASTLINE}" vector-effect="non-scaling-stroke" aria-hidden="true"/><circle class="hm-user-location-marker" r="7" fill="#1769aa" stroke="#fff" stroke-width="3" vector-effect="non-scaling-stroke" hidden/></g>
	          </g>
	        </svg>
	        </div>
	          <div class="hm-road-key" role="group" aria-label="五畿七道地圖圖例" hidden>${ROAD_GROUPS.map(group=>`<span class="hm-road-key-item"><i style="--road-color:${group.color}" aria-hidden="true"></i>${esc(group.label)}</span>`).join('')}</div>
	          <div class="hm-zoom-controls" role="group" aria-label="地圖縮放"><button type="button" class="hm-zoom-in" aria-label="放大地圖" title="放大">+</button><button type="button" class="hm-zoom-out" aria-label="縮小地圖" title="縮小">−</button></div><button type="button" class="hm-refresh atlas-map-refresh" aria-label="更新歷史地圖" title="更新這張地圖"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11a8 8 0 0 0-14.8-3L3 11"/><path d="M3 5v6h6"/><path d="M4 13a8 8 0 0 0 14.8 3L21 13"/><path d="M21 19v-6h-6"/></svg></button>
          <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="hm-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0v-5h5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button>
          <section class="hm-timeline" aria-label="地圖年份切片"><div class="hm-year-buttons" role="group" aria-label="已核實年份切片">${SLICES.map((s,i)=>`<button type="button" data-year="${s.key}" aria-label="${esc(s.label)}" aria-pressed="${i===0}"><strong>${esc(s.short)}</strong><span>${esc(s.sub)}</span></button>`).join('')}<button type="button" data-map-view="roads" aria-label="五畿七道地圖" aria-pressed="false"><strong>五畿<br>七道</strong></button></div><label class="hm-range-label" for="hm-year-range"><span>選擇年份切片</span><output class="hm-year-output" for="hm-year-range">${esc(SLICES[0].label)}</output></label><input class="hm-year-range" id="hm-year-range" type="range" min="0" max="${SLICES.length-1}" step="1" value="0" aria-label="選擇地圖年份切片"></section>
        </div>
        <p class="hm-timeline-status" role="status" aria-live="polite"></p><p class="hm-data-status" role="status" aria-live="polite"></p>
        <div class="hm-layer-controls" role="group" aria-label="地圖圖層切換"><label><input type="checkbox" data-boundary-layer checked> 區域填色與疆界</label><label><input type="checkbox" data-label-layer checked> 地名標籤</label><label><input type="checkbox" data-domain-layer> 1868 藩領分組示意</label></div>
        <div class="hm-legend" aria-label="地圖色彩圖例"><span class="hm-history-legend"><i class="hm-year-swatch"></i>舊國按各國分色，保留國界與名稱</span><span class="hm-roads-legend" hidden><i class="hm-year-swatch"></i>同一道各國同色，深色線為國界</span></div>
      </div>
      <aside class="hm-reading" aria-label="古道分區、國名歸屬及資料來源">
        <section class="hm-roads" aria-labelledby="hm-roads-title" hidden><h2 id="hm-roads-title">古代五畿七道・國名歸屬</h2><p class="hm-road-note">以《延喜式》成熟期令制國（約10世紀初）分類；彩色標示套用於幕末復原舊國幾何，非古代實測疆界。</p><div class="hm-road-list">${ROAD_GROUPS.map(group=>`<div class="hm-road-item"><i style="--road-color:${group.color}" aria-hidden="true"></i><strong>${esc(group.label)}<small>${esc(group.subtitle)}</small></strong><span>${esc(group.members)}</span><a href="${group.source}" target="_blank" rel="noopener noreferrer" aria-label="${esc(group.label)}名單來源：${esc(group.sourceTitle)}">來源</a></div>`).join('')}</div><p class="hm-road-note">東海道名單採771年武藏由東山道改隸後配置；西海道為九國與壹岐、對馬二島。</p></section>
        <details class="hm-sources atlas-map-sources"><summary>歷史切片來源、署名與授權</summary>
          <p>幕末六十八國與1868年73區：五畿七道獨立視圖以 <code>kuni68</code> 對照各道；底圖由History Omakase依本田健一氏「幕末期近世村領域」及農林水產省2015年農業集落界復原。幕末圖合併成68國並疊加舊國內界線；1868切片使用來源原始73區圖層，採 <code>kuni</code> 名稱。幾何不含北海道；資料及衍生圖層依 CC BY-SA 4.0 授權。<a href="https://www.historyomakase.com/en/sources/" target="_blank" rel="noopener noreferrer">資料來源與授權</a>。</p>
          <p>1886年切片省略：NIHU候選資料標示 CC BY-NC，無法確認符合公開網站使用條件，因此不納入。</p>
          <p>1920-01-01、1950-10-01及2000-10-01：國土交通省MLIT N03 v2.2，CODH加工TopoJSON各含47縣（北海道至沖繩）；CODH metadata標示 CC BY-SA 4.0。署名：CODH歷史行政區域資料集β版（<a href="https://doi.org/10.20676/00000447" target="_blank" rel="noopener noreferrer">doi:10.20676/00000447</a>），以及國土交通省「国土数値情報 行政区域データ N03-v2_2」。<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-v2_2.html" target="_blank" rel="noopener noreferrer">MLIT資料頁</a>。</p>
          <p>1950年資料包含沖繩縣及奄美地區以便比較，但當時兩地實際由美國軍政管理，並非日本政府直接施政；此切片不是當時施政權界線。<a href="https://ndlsearch.ndl.go.jp/rnavi/politics/Okinawa1945_1972" target="_blank" rel="noopener noreferrer">國立國會圖書館說明</a>。</p>
          <p>官方重建方法：1920年以1950年N03及舊版地圖回溯；1950年依1995年邊界與沿革回推；2000年依1:25,000地形圖整備。此低解析歷史資料的微小飛地可能退化或缺漏；轉換時移除無面積的線／點片段。</p>
          <p>2019-01-01的MLIT N03 47都道府縣幾何（100公尺簡化）作為所有年份與五畿七道共用的陸地底圖及裁切遮罩；海岸線由同一來源的外側線段提取，各歷史年份只疊加來源支持的內界線。署名：「国土数値情報（行政区域データ）」（國土交通省、2019年1月1日時點）を加工して作成；<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer">MLIT N03-2019</a>。中間派生署名：<a href="https://github.com/piuccio/open-data-jp-prefectures-geojson/tree/513fb852832c99470e16b95a30ddd68bf3469dc0" target="_blank" rel="noopener noreferrer">Prefecture dissolve: © 2019 Fabio Crisci, open-data-jp-prefectures-geojson, MIT</a>（<a href="https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/513fb852832c99470e16b95a30ddd68bf3469dc0/LICENSE" target="_blank" rel="noopener noreferrer">MIT授權</a>）；<a href="https://github.com/cw91020251212/Japan-live-camera/blob/main/atlas/docs/prefecture-geometry.md" target="_blank" rel="noopener noreferrer">製圖說明</a>。</p>
          <p>家康年代未列入目前切片：國立公文書館年表將關原之戰定於1600年、家康受任征夷大將軍定於1603年（<a href="https://www.archives.go.jp/exhibition/digital/ieyasu/history.html" target="_blank" rel="noopener noreferrer">年表</a>）。Miru Lab提供1600年戰國勢力復原圖，但將勢力近似分配至633郡，屬作者依史料整理的推估，不是同期實測疆界；<a href="https://miru-lab.jp/contents/sengoku-map" target="_blank" rel="noopener noreferrer">1600年復原圖與方法</a>。</p>
        </details>
      </aside>
    </div>
	  </section>`;

	  const get=<T extends Element>(selector:string):T=>root.querySelector<T>(selector)!;
	  const roadKey=get<HTMLElement>('.hm-road-key');
	  for(const [index,item] of Array.from(roadKey.querySelectorAll<HTMLElement>('.hm-road-key-item')).entries()){
	    const group=ROAD_GROUPS[index];
	    if(!group)continue;
	    const button=document.createElement('button');
	    button.type='button';button.className='hm-road-key-item';button.dataset.roadFilter=group.key;
	    button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',`只顯示${group.label}`);
	    const swatch=item.querySelector('i');
	    if(swatch)button.append(swatch.cloneNode(true));
	    button.append(document.createTextNode(group.label));
	    item.replaceWith(button);
	  }
	  const svg=get<SVGSVGElement>('#hm-interactive-map'),world=get<SVGGElement>('.hm-world'),refreshButton=get<HTMLButtonElement>('.hm-refresh');
  svg.querySelector('defs')?.insertAdjacentHTML('afterbegin',historyGradientDefinitions());
  const frame=get<HTMLElement>('.hm-map-frame'),fullscreen=get<HTMLButtonElement>('.wh-fullscreen'),userLocationButton=get<HTMLButtonElement>('.hm-user-location'),eraSlices=get<SVGGElement>('.hm-slices');
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const range=get<HTMLInputElement>('.hm-year-range'),output=get<HTMLOutputElement>('.hm-year-output');
	  const timeline=get<HTMLElement>('.hm-timeline');
  const status=get<HTMLElement>('.hm-timeline-status');
  const boundaryToggle=get<HTMLInputElement>('[data-boundary-layer]'),labelToggle=get<HTMLInputElement>('[data-label-layer]'),domainToggle=get<HTMLInputElement>('[data-domain-layer]');
  const oldGroup=get<SVGGElement>('.hm-old-layer'),domainGroup=get<SVGGElement>('.hm-domain-layer');
  const currentGroup=get<SVGGElement>('.hm-current-layer'),currentOkinawaGroup=get<SVGGElement>('.hm-current-okinawa-layer');
  const landUnderlay=get<SVGPathElement>('.hm-land-underlay');
  const oldShapes=get<SVGGElement>('.hm-old-shapes'),oldBorders=get<SVGGElement>('.hm-old-borders'),oldNames=get<SVGGElement>('.hm-old-names'),roadNameLayer=get<SVGGElement>('.hm-road-names');
  const domainShapes=get<SVGGElement>('.hm-domain-shapes'),domainNames=get<SVGGElement>('.hm-domain-names');
  const currentShapes=get<SVGGElement>('.hm-current-shapes'),currentBorders=get<SVGGElement>('.hm-current-borders'),currentNames=get<SVGGElement>('.hm-current-names');
  const currentOkinawaShapes=get<SVGGElement>('.hm-current-okinawa-shapes'),currentOkinawaNames=get<SVGGElement>('.hm-current-okinawa-names');
  const staticGroups=new Map<string,SVGGElement>(),staticShapes=new Map<string,SVGGElement>(),staticNames=new Map<string,SVGGElement>();
  for(const slice of SLICES.filter(item=>['1868','1920','1950','2000'].includes(item.key))){staticGroups.set(slice.key,get<SVGGElement>(`.hm-static-${slice.key}`));staticShapes.set(slice.key,staticGroups.get(slice.key)!.querySelector<SVGGElement>('.hm-static-shapes')!);staticNames.set(slice.key,staticGroups.get(slice.key)!.querySelector<SVGGElement>('.hm-static-names')!);}
	  const oldLabels:SVGTextElement[]=[],domainLabels:SVGTextElement[]=[],currentLabels:SVGTextElement[]=[],staticLabels=new Map<string,SVGTextElement[]>(SLICES.map(s=>[s.key,[]]));
  const controller=new AbortController();
  let renderController=new AbortController();
  let dataVersion='unversioned',dataUpdatedAt='',dataRefreshing=false,refreshToken='',refreshSignal:AbortSignal|null=null;
  const dataSignal=()=>refreshSignal??renderController.signal;
  const dataStatus=get<HTMLElement>('.hm-data-status');
  // Match the route's exact preload URL on first paint; the versioned URL is
  // used after the manifest arrives and for explicit refreshes.
  const dataUrl=(path:string):string=>dataVersion==='unversioned'?`${BASE}${path}`:`${BASE}${path}?v=${encodeURIComponent(dataVersion)}${refreshToken?`&refresh=${refreshToken}`:''}`;
  function setDataStatus(message:string):void{dataStatus.textContent=message;}
  async function loadManifest(force=false,signal:AbortSignal=controller.signal):Promise<HistoryManifest>{
    const url=`${BASE}history-data/manifest.json${force?`?refresh=${Date.now()}`:''}`;
    const manifest=await fetchJson<HistoryManifest>(url,signal,force);
    if(!validManifest(manifest))throw new Error('Invalid history data manifest');
    return manifest;
  }
  function setManifest(manifest:HistoryManifest):void{
    const currentDate=Date.parse(dataUpdatedAt),nextDate=Date.parse(manifest.updatedAt);
    if(Number.isFinite(currentDate)&&Number.isFinite(nextDate)&&nextDate<currentDate)return;
    dataVersion=manifest.version;dataUpdatedAt=manifest.updatedAt;
    setDataStatus(`資料版本：${manifest.version.replace(/^sha256-/,'').slice(0,12)}…｜資料更新：${manifest.updatedAt}`);
  }
	  let view:'history'|'roads'='history';
	  let selected=0,currentReady=false,currentShapesReady=false,currentFailed=false,domainLoading=false,domainReady=false,oldReady=false,oldFailed=false,width=0,height=0,minK=0,layoutFrame=0;
	  let dataGeneration=0,currentRenderGeneration=0,currentRenderStage:'idle'|'shapes'|'details'|'labels'|'ready'='idle';
	  let selectedRoad:string|null=null;
	  let paintFrame=0,pendingView:AtlasView|null=null;
  let focusPending=false,autoFocusTimer=0;
  const roadBounds=new Map<string,MapBounds>();
  const labelMeta=new WeakMap<SVGTextElement,{x:number;y:number;w:number;key:string}>();
  let lastLabelK=-1,lastLabelCount=-1,labelsDirty=true;
  const viewport=bindAtlasViewport(svg,{extent:{width:960,height:960},onChange:paint,onCommit:next=>{if(paintFrame){window.cancelAnimationFrame(paintFrame);paintFrame=0;pendingView=null;draw(next);}else updateLabels(next.k);}});
  const userLocationMarker=get<SVGCircleElement>('.hm-user-location-marker');
  const showUserLocation=(position:{latitude:number;longitude:number}):void=>{const [x,y]=atlasPointFromGeo(position.latitude,position.longitude);const next=viewport.getView();viewport.setView({k:Math.max(next.k,minK*1.8),cx:x,cy:y},{allowCenterOutside:true});userLocationMarker.setAttribute('cx',String(x));userLocationMarker.setAttribute('cy',String(y));userLocationMarker.removeAttribute('hidden');};
  let unbindUserLocation=bindUserLocation(userLocationButton,showUserLocation);
  function draw(next:AtlasView):void {const tx=width/2-next.cx*next.k,ty=height/2-next.cy*next.k;world.setAttribute('transform',`matrix(${next.k} 0 0 ${next.k} ${tx} ${ty})`);updateLabels(next.k);}
  function paint(next:AtlasView,continuous=false):void {if(!continuous){if(paintFrame)window.cancelAnimationFrame(paintFrame);paintFrame=0;pendingView=null;draw(next);return;}pendingView=next;if(!paintFrame)paintFrame=window.requestAnimationFrame(()=>{paintFrame=0;const latest=pendingView;pendingView=null;if(latest)draw(latest);});}
  function stopAutoCentering():void {if(autoFocusTimer)window.clearTimeout(autoFocusTimer);autoFocusTimer=0;world.classList.remove('hm-auto-centering');}
  function focusRoad(key:string):void {
    const bounds=roadBounds.get(key);
    if(!bounds){focusPending=!oldReady&&!oldFailed;return;}
    if(width<=0||height<=0){focusPending=true;return;}
    focusPending=false;stopAutoCentering();
    const padding=1.22,availableWidth=Math.max(1,width-36),availableHeight=Math.max(1,height-36);
    const k=Math.min(availableWidth/(Math.max(1,bounds.maxX-bounds.minX)*padding),availableHeight/(Math.max(1,bounds.maxY-bounds.minY)*padding));
    const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
    if(!reducedMotion)world.classList.add('hm-auto-centering');
    viewport.setView({k,cx:(bounds.minX+bounds.maxX)/2,cy:(bounds.minY+bounds.maxY)/2},{allowCenterOutside:true});
    if(!reducedMotion)autoFocusTimer=window.setTimeout(stopAutoCentering,360);
  }
  const cancelAutoCentering=()=>stopAutoCentering();
  svg.addEventListener('pointerdown',cancelAutoCentering,{signal:controller.signal});
  svg.addEventListener('wheel',cancelAutoCentering,{signal:controller.signal});
  svg.addEventListener('keydown',cancelAutoCentering,{signal:controller.signal});
  controller.signal.addEventListener('abort',()=>renderController.abort(),{once:true});
  controller.signal.addEventListener('abort',stopAutoCentering,{once:true});
  function scheduleLayout(force=false):void {if(layoutFrame)window.cancelAnimationFrame(layoutFrame);layoutFrame=window.requestAnimationFrame(()=>{layoutFrame=0;layout(force);});}
  function layout(force=false):void {const rect=svg.getBoundingClientRect(),w=Math.round(rect.width)||375,h=Math.round(rect.height)||450;if(!force&&w===width&&h===height)return;const first=width===0,oldMin=minK,previous=viewport.getView();width=w;height=h;minK=Math.min((w-24)/MAP_FRAME.width,(h-24)/MAP_FRAME.height);const nextMin=Math.max(.12,minK);viewport.setFrame(w,h,nextMin,Math.max(20,nextMin*48));if(first)viewport.setView({k:nextMin,cx:MAP_FRAME.width/2,cy:MAP_FRAME.height/2});else viewport.setView({k:previous.k/Math.max(oldMin,.001)*nextMin,cx:previous.cx,cy:previous.cy});updateLabels();}
  function updateLabels(k=viewport.getView().k):void {
    if(!labelsDirty&&k===lastLabelK)return;
    const key=SLICES[selected].key,zoom=k/Math.max(minK,.001),candidates:SVGTextElement[]=[];
	    if(labelToggle.checked){if((view==='roads'||key==='bakumatsu')&&oldReady)candidates.push(...oldLabels);if(view==='history'&&key==='2019'&&currentReady)candidates.push(...currentLabels);if(view==='history')candidates.push(...(staticLabels.get(key)||[]));if(view==='history'&&key==='1868'&&domainReady&&domainToggle.checked&&zoom>=2.2)candidates.push(...domainLabels);}
	    if(view==='roads'&&selectedRoad!==null){for(let i=candidates.length-1;i>=0;i--){const label=candidates[i];if(label.classList.contains('hm-old-label')&&ROAD_BY_KUNI.get(label.dataset.name||'')?.key!==selectedRoad)candidates.splice(i,1);}for(const label of oldLabels)if(ROAD_BY_KUNI.get(label.dataset.name||'')?.key!==selectedRoad)label.style.display='none';}
    const metaOf=(label:SVGTextElement)=>{
      let meta=labelMeta.get(label);
      if(!meta){
        meta={
          x:Number(label.getAttribute('x')),
          y:Number(label.getAttribute('y')),
          w:Array.from(label.textContent||'').length*PREFECTURE_LABEL_FONT*1.25,
          key:`${label.dataset.slice||label.classList.contains('hm-current-label')?'current':''}-${label.dataset.code||label.dataset.index||label.dataset.name}`,
        };
        labelMeta.set(label,meta);
      }
      return meta;
    };
    const boxes=candidates.map(label=>{const m=metaOf(label),x=m.x*k,y=m.y*k;return{code:m.key,left:x-m.w/2,top:y-PREFECTURE_LABEL_FONT*.72,right:x+m.w/2,bottom:y+PREFECTURE_LABEL_FONT*.72};});
    // Only the selected view participates in collision layout.  Keeping all
    // previously loaded labels in this pass made every later year pay the
    // 2019 label cost even though its layer was hidden.
    const visible=visibleMapLabels(boxes,null),all=candidates;
    const scaleChanged=k!==lastLabelK||labelsDirty||all.length!==lastLabelCount;
    const fontSize=scaleChanged?`${PREFECTURE_LABEL_FONT/k}px`:'';
    for(const label of all){
      if(scaleChanged)label.style.fontSize=fontSize;
      const nextDisplay=visible.has(metaOf(label).key)?'':'none';
      if(label.style.display!==nextDisplay)label.style.display=nextDisplay;
    }
    labelsDirty=false;lastLabelK=k;lastLabelCount=all.length;
  }
	  function statusText(key:string):string {if(key==='bakumatsu')return oldFailed?'幕末六十八國資料載入失敗。':'幕末六十八國復原圖：不含北海道。';if(key==='1868')return `1868年73區切片：不含北海道。${domainToggle.checked?'藩領分組僅為局部示意，非完整藩界。':''}`;const slice=SLICES.find(s=>s.key===key)!;if(key==='1950')return '1950-10-01：47區資料；沖繩及奄美當時由美國軍政管理。';if(key==='2019'){if(currentFailed)return '2019年縣界資料載入失敗。';if(currentRenderStage==='shapes')return '正在繪製都道府縣界線…';if(currentRenderStage==='details')return '正在加入內部邊界與海岸線…';if(currentRenderStage==='labels')return '正在整理地名標籤…';return currentReady?'2019-01-01：47都道府縣，含北海道。':'正在載入2019年都道府縣資料…';}return `${slice.date}：47都道府縣，含北海道。`;}
  let cachedOldPaths:SVGPathElement[]|null=null;
  const oldShapePaths=()=>cachedOldPaths??=Array.from(oldShapes.querySelectorAll<SVGPathElement>('.hm-old-boundary,.hm-old-underlays path'));
  function updateSlice():void {
	    const slice=SLICES[selected],key=slice.key,roads=view==='roads';
	    timeline.classList.toggle('is-roads',roads);
	    range.value=String(selected);range.disabled=roads;output.value=roads?'五畿七道':slice.label;output.textContent=roads?'五畿七道':slice.label;
	    root.querySelectorAll<HTMLButtonElement>('[data-year]').forEach(button=>button.setAttribute('aria-pressed',String(!roads&&button.dataset.year===key)));
	    root.querySelectorAll<HTMLButtonElement>('[data-map-view]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mapView===view)));
	    root.querySelectorAll<HTMLButtonElement>('[data-road-filter]').forEach(button=>button.setAttribute('aria-pressed',String(roads&&button.dataset.roadFilter===selectedRoad)));
		    get<HTMLElement>('.hm-roads').hidden=!roads;
	    get<HTMLElement>('.hm-road-key').hidden=!roads;
    get<HTMLElement>('.hm-history-legend').hidden=roads;
	    get<HTMLElement>('.hm-roads-legend').hidden=!roads;
	    oldGroup.style.display=(roads||key==='bakumatsu')&&oldReady?'':'none';
		    for(const path of oldShapePaths()){const name=path.dataset.kuni||path.dataset.name||'';path.setAttribute('fill',gradientFill(roads?historicFill(name):keyColor(name)));path.style.display=!roads||selectedRoad===null||ROAD_BY_KUNI.get(name)?.key===selectedRoad?'':'none';}
    for(const [name,group] of staticGroups)group.style.display=!roads&&name===key?'':'none';
    currentGroup.style.display=!roads&&key==='2019'&&currentShapesReady?'':'none';
    currentOkinawaGroup.style.display=!roads&&key==='2019'&&currentShapesReady?'':'none';
    landUnderlay.style.display=!roads&&key==='2019'&&currentShapesReady&&boundaryToggle.checked?'none':'';
    domainGroup.style.display=!roads&&key==='1868'&&domainToggle.checked&&domainReady?'':'none';
	    roadNameLayer.replaceChildren();
	    roadNameLayer.style.display='none';
    domainToggle.disabled=roads||key!=='1868';
    eraSlices.classList.toggle('hm-boundaries-hidden',!boundaryToggle.checked);
    eraSlices.classList.toggle('hm-labels-hidden',!labelToggle.checked);
    svg.setAttribute('aria-label',roads?'五畿七道分區互動地圖':'日本歷史疆界互動地圖');
	    const selectedRoadGroup=ROAD_GROUPS.find(group=>group.key===selectedRoad);
	    status.textContent=roads?(oldFailed?'五畿七道資料載入失敗。':selectedRoadGroup?`只顯示${selectedRoadGroup.label}（${selectedRoadGroup.subtitle}）；再按該道顯示全部。不含北海道。`:'五畿七道：同道同色，深色國界；點選道名只看該道，再按一次顯示全部。不含北海道。'):statusText(key);
	    labelsDirty=true;
	    updateLabels();
	  }
	  function releaseCurrentVisuals():void {
	    currentShapes.replaceChildren();currentOkinawaShapes.replaceChildren();
	    currentBorders.replaceChildren();currentNames.replaceChildren();currentOkinawaNames.replaceChildren();
	    svg.querySelector<SVGPathElement>('.hm-coastline-okinawa')?.remove();
	    currentLabels.length=0;currentReady=false;currentShapesReady=false;currentRenderStage='idle';labelsDirty=true;
	  }
	  function resetTransientLayers():void {
	    releaseCurrentVisuals();
	    currentPromise=null;
	    const mainlandClip=svg.querySelector<SVGClipPathElement>('#hm-mainland-clip');
	    if(mainlandClip)mainlandClip.innerHTML=MAINLAND_CLIP;
	    const okinawaClip=svg.querySelector<SVGClipPathElement>('#hm-okinawa-inset-clip');
	    if(okinawaClip)okinawaClip.innerHTML=`<path d="${PREF_GEOMETRY['47'].d}" clip-rule="evenodd"/>`;
	    svg.querySelector<SVGPathElement>('.hm-land-underlay')?.setAttribute('d',PREF_COASTLINE);
	    svg.querySelector<SVGPathElement>('.hm-coastline')?.setAttribute('d',PREF_COASTLINE);
	    for(const [sliceKey,group] of staticGroups){
	      group.querySelector('.hm-static-shapes')?.replaceChildren();
	      group.querySelector('.hm-static-names')?.replaceChildren();
	      group.querySelector('.hm-static-borders')?.remove();
	      staticLabels.set(sliceKey,[]);
	    }
	    staticSlicePromises.clear();
	    domainShapes.replaceChildren();domainNames.replaceChildren();domainLabels.length=0;domainReady=false;domainLoading=false;
	    currentFailed=false;
	    labelsDirty=true;lastLabelK=-1;lastLabelCount=-1;
	  }
  function cancelCurrentRender(clearPartial=true):void {
    renderController.abort();
    renderController=new AbortController();
    currentRenderGeneration++;
    currentPromise=null;
    if(clearPartial&&!currentReady)releaseCurrentVisuals();
  }
	  function select(index:number):void {
	    const nextIndex=Math.max(0,Math.min(SLICES.length-1,Math.round(index)));
	    view='history';selectedRoad=null;selected=nextIndex;
	    const key=SLICES[selected].key;
	    if(key!=='2019'&&currentRenderStage!=='idle')cancelCurrentRender();
	    updateSlice();
	    if(key==='2019')void ensureCurrent();
	    else if(staticGroups.has(key))void ensureStaticSlice(key);
	  }
	  range.addEventListener('input',()=>{if(view==='roads'){range.value=String(selected);return;}select(Number(range.value));});root.querySelectorAll<HTMLButtonElement>('[data-year]').forEach(button=>button.addEventListener('click',()=>select(SLICES.findIndex(s=>s.key===button.dataset.year))));
	  root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.addEventListener('click',()=>{view='roads';updateSlice();});
	  boundaryToggle.addEventListener('change',updateSlice);labelToggle.addEventListener('change',updateSlice);domainToggle.addEventListener('change',()=>{updateSlice();if(domainToggle.checked&&!domainReady&&!domainLoading)void loadDomains();});
	  root.querySelectorAll<HTMLButtonElement>('[data-road-filter]').forEach(button=>button.addEventListener('click',()=>{if(view!=='roads')return;selectedRoad=selectedRoad===button.dataset.roadFilter?null:button.dataset.roadFilter??null;updateSlice();if(selectedRoad)focusRoad(selectedRoad);}));
	  get<HTMLButtonElement>('.hm-zoom-in').addEventListener('click',()=>{stopAutoCentering();viewport.zoomBy(1.35);});get<HTMLButtonElement>('.hm-zoom-out').addEventListener('click',()=>{stopAutoCentering();viewport.zoomBy(1/1.35);});
  refreshButton.addEventListener('click',()=>{void refreshData();});
  root.querySelectorAll<SVGGElement>('.hm-prefecture').forEach(group=>{group.addEventListener('click',()=>{const pref=PREFECTURES.find(item=>item.code===group.dataset.code);if(pref)status.textContent=`都道府縣：${pref.zh}。`;});group.addEventListener('keydown',event=>{if((event as KeyboardEvent).key==='Enter'||(event as KeyboardEvent).key===' '){event.preventDefault();group.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});});
  for(const group of [...Array.from(staticGroups.values()),oldGroup,currentGroup])group.addEventListener('click',event=>{const target=event.target as SVGElement,name=target.dataset.name;if(name)status.textContent=`${SLICES[selected].label}・${name}`;});
  async function loadCurrent(generation:number):Promise<void>{
    try{
      const active=()=>!controller.signal.aborted&&generation===currentRenderGeneration;
      if(!active())return;

      const mainlandClip=svg.querySelector<SVGClipPathElement>('#hm-mainland-clip')!;
      const okinawaClip=svg.querySelector<SVGClipPathElement>('#hm-okinawa-inset-clip')!;
      const mainlandClipFrag=document.createDocumentFragment(),okinawaClipFrag=document.createDocumentFragment();
      const mainlandParts:string[]=[];
      // Reuse checked in-memory MLIT N03 2019 geometry for fills, clips, coastline,
      // and internal borders (same data used by prefecture-atlas.ts at locked 60fps).
      // This avoids fetching/rendering raw multi-megabyte GeoJSON that freezes zoom.
      const curShapeFrag=document.createDocumentFragment(),okiShapeFrag=document.createDocumentFragment();
      const curNameFrag=document.createDocumentFragment(),okiNameFrag=document.createDocumentFragment();
      const labelNodes:SVGTextElement[]=[];
      for(const pref of PREFECTURES){
        const code=pref.code,inset=code==='47',d=PREF_GEOMETRY[code].d;
        if(!inset)mainlandParts.push(d);
        const clipShape=svgElement<SVGPathElement>('path',{d,'clip-rule':'evenodd'});
        (inset?okinawaClipFrag:mainlandClipFrag).append(clipShape);
        const neutral=svg.querySelector<SVGPathElement>(`.hm-prefecture[data-code="${code}"] .hm-pref-shape`);
        if(!neutral)throw new Error(`Missing neutral base shape for prefecture ${code}`);
        neutral.setAttribute('d',d);
        const fill=gradientFill(code==='01'?'#82b58e':PREFECTURE_PALETTE[PREF_GEOMETRY[code].color]);
        const path=svgElement<SVGPathElement>('path',{class:'hm-current-boundary','data-code':code,d,fill,'fill-opacity':'1',stroke:'none'});
        path.dataset.name=pref.zh;
        path.append(svgElement<SVGTitleElement>('title'));path.querySelector('title')!.textContent=`${path.dataset.name}・MLIT N03 2019`;
        (inset?okiShapeFrag:curShapeFrag).append(path);
        const wrapper=document.createElementNS(svgNS,'g');wrapper.innerHTML=prefectureLabelMarkup(code);
        const label=wrapper.querySelector<SVGTextElement>('.hm-current-label');
        if(label){(inset?okiNameFrag:curNameFrag).append(label);labelNodes.push(label);}
      }
      mainlandClip.replaceChildren(mainlandClipFrag);okinawaClip.replaceChildren(okinawaClipFrag);
      svg.querySelector<SVGPathElement>('.hm-land-underlay')?.setAttribute('d',mainlandParts.join(''));
      currentShapes.querySelector('.hm-current-underlays')?.remove();
      currentOkinawaShapes.querySelector('.hm-current-okinawa-underlay')?.remove();
      currentShapes.append(curShapeFrag);currentOkinawaShapes.append(okiShapeFrag);

      const network=svgElement<SVGPathElement>('path',{class:'hm-boundary-network hm-current-boundaries',d:PREF_INTERNAL_BOUNDARIES,fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'});
      currentBorders.append(network);
      const coastPath=svg.querySelector<SVGPathElement>('.hm-coastline')!;
      coastPath.setAttribute('d',PREF_COASTLINE);
      if(!svg.querySelector('.hm-coastline-okinawa')){
        const okinawaCoast=svgElement<SVGPathElement>('path',{class:'hm-coastline hm-coastline-okinawa',d:PREF_GEOMETRY['47'].d,fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'});
        coastPath.parentNode?.insertBefore(okinawaCoast,coastPath.nextSibling);
      }
      currentNames.append(curNameFrag);currentOkinawaNames.append(okiNameFrag);
      currentLabels.push(...labelNodes);
      currentShapesReady=true;currentReady=true;currentRenderStage='ready';labelsDirty=true;updateSlice();
    }catch(error){
      if(controller.signal.aborted||generation!==dataGeneration)return;
      currentFailed=true;
      console.error('Historical map modern boundary data failed',error);
      updateSlice();
    }
  }

	  async function loadOld(generation=dataGeneration):Promise<void>{
    try{
      const noStore=Boolean(refreshSignal);
      const[data,borders]=await Promise.all([
        fetchJson<AreaCollection>(dataUrl('history-data/provinces-1868-dissolved.geojson'),dataSignal(),noStore),
        fetchJson<LineCollection>(dataUrl('history-data/provinces-1868-internal-borders.geojson'),dataSignal(),noStore),
      ]);
      if(!validCollection(data))throw new Error('Invalid Bakumatsu old-country GeoJSON');
      const unclassified=data.features.map(feature=>text(feature.properties?.kuni68)||text(feature.properties?.kuni)).filter(name=>!ROAD_BY_KUNI.has(name));
      if(unclassified.length)throw new Error(`Unclassified Bakumatsu countries: ${unclassified.join(', ')}`);
      if(!validLineCollection(borders))throw new Error('Invalid Bakumatsu internal-border GeoJSON');
      if(controller.signal.aborted||generation!==dataGeneration)return;
      const shapeFrag=document.createDocumentFragment(),nameFrag=document.createDocumentFragment();
      data.features.forEach((feature,index)=>{
        const name=text(feature.properties?.kuni68)||text(feature.properties?.kuni),group=ROAD_BY_KUNI.get(name);
        if(group){
          const next=boundsForGeometry(feature.geometry),previous=roadBounds.get(group.key);
          roadBounds.set(group.key,previous?{
            minX:Math.min(previous.minX,next.minX),minY:Math.min(previous.minY,next.minY),
            maxX:Math.max(previous.maxX,next.maxX),maxY:Math.max(previous.maxY,next.maxY),
          }:next);
        }
        const wrapper=document.createElementNS(svgNS,'g');wrapper.innerHTML=featureMarkup(feature,index,'old');
        const boundary=wrapper.querySelector<SVGPathElement>('.hm-old-boundary');
        if(boundary){boundary.dataset.slice='bakumatsu';shapeFrag.append(boundary);}
        const label=wrapper.querySelector<SVGTextElement>('.hm-old-label');
        if(label){label.dataset.slice='bakumatsu';nameFrag.append(label);oldLabels.push(label);}
      });
      oldShapes.append(shapeFrag);oldNames.append(nameFrag);
      cachedOldPaths=null;
      const network=svgElement<SVGPathElement>('path',{class:'hm-boundary-network hm-old-boundaries',d:borders.features.map(feature=>pathForLineGeometry(feature.geometry)).join(''),fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'});
      oldBorders.append(network);oldReady=true;labelsDirty=true;updateSlice();
      if(focusPending&&selectedRoad)focusRoad(selectedRoad);
	  }catch(error){
	    if(!controller.signal.aborted&&generation===dataGeneration){oldFailed=true;focusPending=false;console.error('Historical map Bakumatsu data failed',error);updateSlice();}
    }
  }
	  async function loadDomains(generation=dataGeneration):Promise<void>{domainLoading=true;try{const data=await fetchJson<AreaCollection>(dataUrl('history-data/domains-1868.geojson'),dataSignal(),Boolean(refreshSignal));if(!validCollection(data))throw new Error('Invalid 1868 domains GeoJSON');if(controller.signal.aborted||generation!==dataGeneration)return;data.features.forEach((feature,index)=>{const wrapper=document.createElementNS(svgNS,'g');wrapper.innerHTML=featureMarkup(feature,index,'domain');const boundary=wrapper.querySelector<SVGPathElement>('.hm-domain-boundary');if(boundary){boundary.dataset.name=text(feature.properties?.name);domainShapes.append(boundary);}const label=wrapper.querySelector<SVGTextElement>('.hm-domain-label');if(label){label.dataset.slice='domain';domainNames.append(label);domainLabels.push(label);}});domainReady=true;labelsDirty=true;updateSlice();}catch(error){if(!controller.signal.aborted&&generation===dataGeneration){domainToggle.checked=false;console.error('Historical map domains data failed',error);updateSlice();}}finally{if(generation===dataGeneration)domainLoading=false;}}
	  let currentPromise:Promise<void>|null=null;
	  const ensureCurrent=():Promise<void>=>{
	    if(currentReady||currentFailed)return Promise.resolve();
	    if(!currentPromise){const generation=++currentRenderGeneration;const task=loadCurrent(generation);currentPromise=task;void task.finally(()=>{if(currentPromise===task)currentPromise=null;});}
	    return currentPromise;
	  };
  const staticSlicePromises=new Map<string,Promise<void>>();
  const ensureStaticSlice=(key:string):Promise<void>=>{
    const existing=staticSlicePromises.get(key);
    if(existing)return existing;
    const slice=SLICES.find(item=>item.key===key);
    if(!slice)return Promise.resolve();
	    const generation=dataGeneration;
	    const task=(async()=>{
      try{
        const noStore=Boolean(refreshSignal);
        const [data,borders]=await Promise.all([
          fetchJson<AreaCollection>(dataUrl(`history-data/${slice.file}`),dataSignal(),noStore),
          fetchJson<LineCollection>(dataUrl(`history-data/internal-borders-${slice.key}.geojson`),dataSignal(),noStore),
        ]);
        if(controller.signal.aborted||generation!==dataGeneration)return;
        const expected=slice.key==='1868'?73:47;
        if(!validCollection(data)||data.features.length!==expected)throw new Error(`Invalid ${slice.key} history collection`);
        if(!validLineCollection(borders))throw new Error(`Invalid ${slice.key} internal-border GeoJSON`);
        if(slice.key==='1868'&&data.features.some(feature=>!ROAD_BY_KUNI.has(text(feature.properties?.kuni68)||text(feature.properties?.kuni))))throw new Error('Unclassified 1868 province in route system');
        if(slice.key!=='1868'&&data.features.some(feature=>feature.properties?.dataDate!==slice.date))throw new Error(`Wrong source date for ${slice.key}`);
        const group=staticGroups.get(slice.key)!,shapes=staticShapes.get(slice.key)!,names=staticNames.get(slice.key)!,labels=staticLabels.get(slice.key)!;
        const shapeFrag=document.createDocumentFragment(),nameFrag=document.createDocumentFragment();
        data.features.forEach((feature,index)=>{
          const p=feature.properties??{},code=text(p.code),old=slice.key==='1868',name=old?text(p.kuni)||text(p.kuni68,'名稱未標示'):text(p.name)||modernName(p),inset=code==='47',color=old?keyColor(name):PALETTES[slice.key][Number(code||index)%PALETTES[slice.key].length],path=svgElement<SVGPathElement>('path',{class:'hm-slice-boundary','data-name':name,'data-code':code||String(index),d:pathForGeometry(feature.geometry!,inset),fill:gradientFill(color),'fill-opacity':'1',stroke:'none','clip-path':inset?'url(#hm-okinawa-inset-clip)':'url(#hm-mainland-clip)'});
          path.dataset.slice=slice.key;
          path.append(svgElement<SVGTitleElement>('title'));
          path.querySelector('title')!.textContent=`${name}・${slice.date}・${old?'原始73區圖層':'MLIT N03歷史都道府縣'}`;
          shapeFrag.append(path);
          const[x,y]=centerOf(feature.geometry!,inset),label=svgElement<SVGTextElement>('text',{class:'hm-overlay-label hm-slice-label','data-name':name,'data-code':code||String(index),'data-slice':slice.key,x:x.toFixed(2),y:y.toFixed(2),'text-anchor':'middle','dominant-baseline':'central','font-size':String(PREFECTURE_LABEL_FONT)});
          label.textContent=name;
          nameFrag.append(label);
          labels.push(label);
        });
        shapes.append(shapeFrag);names.append(nameFrag);
        const borderGroup=svgElement<SVGGElement>('g',{class:'hm-static-borders','clip-path':'url(#hm-mainland-clip)','pointer-events':'none'});
        borderGroup.append(svgElement<SVGPathElement>('path',{class:'hm-boundary-network hm-slice-boundaries','d':borders.features.map(feature=>pathForLineGeometry(feature.geometry)).join(''),fill:'none','vector-effect':'non-scaling-stroke','aria-hidden':'true'}));
        group.insertBefore(borderGroup,names);
        labelsDirty=true;
        updateSlice();
      }catch(error){
        if(!controller.signal.aborted&&generation===dataGeneration){
          console.error('Historical map source slice failed',error);
          status.textContent=`${SLICES[selected].label}資料載入失敗，請重新整理。`;
        }
      }
    })();
    staticSlicePromises.set(key,task);
    return task;
  };
  async function refreshData():Promise<void>{
    if(dataRefreshing)return;
    dataRefreshing=true;refreshButton.disabled=true;refreshButton.setAttribute('aria-busy','true');status.textContent='正在核對歷史疆界資料版本…';
    const previousSelected=selected,previousView=view,previousRoad=selectedRoad,previousVersion=dataVersion,previousUpdatedAt=dataUpdatedAt,previousRefreshToken=refreshToken,domainWasChecked=domainToggle.checked;
    let rollback: (()=>void)|null=null;
    const refreshController=new AbortController(),timeout=window.setTimeout(()=>refreshController.abort(),20000);
    const abortRefresh=()=>refreshController.abort();
    controller.signal.addEventListener('abort',abortRefresh,{once:true});
    refreshSignal=refreshController.signal;
    try{
      const manifest=await loadManifest(true,refreshController.signal);
      const key=SLICES[previousSelected].key;
      const selectedReady=key==='2019'?currentReady:staticGroups.has(key)?!!staticGroups.get(key)?.querySelector('.hm-slice-boundary'):true;
      const alreadyReady=oldReady&&!oldFailed&&selectedReady&&(!domainWasChecked||domainReady);
      const sameManifest=manifest.version===previousVersion&&manifest.updatedAt===previousUpdatedAt;
      status.textContent=sameManifest&&alreadyReady?'資料已核對，正在重新整理目前圖層…':'資料版本已變更，正在重新整理目前圖層…';
      const oldDate=Date.parse(previousUpdatedAt),newDate=Date.parse(manifest.updatedAt);
      if(Number.isFinite(oldDate)&&Number.isFinite(newDate)&&newDate<oldDate)throw new Error('Refusing to apply an older history manifest');
      const savedChildren=new Map<Element,Node[]>(),saveChildren=(element:Element)=>savedChildren.set(element,Array.from(element.childNodes));
      for(const element of [oldShapes,oldBorders,oldNames,domainShapes,domainNames,currentShapes,currentOkinawaShapes,currentBorders,currentNames,currentOkinawaNames,...staticGroups.values(),...staticShapes.values(),...staticNames.values()])saveChildren(element);
      const mainClip=svg.querySelector<SVGClipPathElement>('#hm-mainland-clip')!,okinawaClip=svg.querySelector<SVGClipPathElement>('#hm-okinawa-inset-clip')!,landUnderlay=svg.querySelector<SVGPathElement>('.hm-land-underlay')!,coastPath=svg.querySelector<SVGPathElement>('.hm-coastline')!,okinawaCoast=svg.querySelector<SVGPathElement>('.hm-coastline-okinawa');
      saveChildren(mainClip);saveChildren(okinawaClip);
      const savedState={oldLabels:[...oldLabels],domainLabels:[...domainLabels],currentLabels:[...currentLabels],staticLabels:new Map([...staticLabels].map(([key,labels])=>[key,[...labels]])),roadBounds:new Map(roadBounds),oldReady,oldFailed,domainReady,domainLoading,currentReady,currentShapesReady,currentFailed,currentRenderStage,landD:landUnderlay.getAttribute('d'),coastD:coastPath.getAttribute('d'),okinawaCoast,okinawaCoastNext:okinawaCoast?.nextSibling??null,neutralD:Array.from(svg.querySelectorAll<SVGPathElement>('.hm-pref-shape')).map(path=>[path,path.getAttribute('d')] as const)};
      rollback=()=>{
        for(const[element,nodes]of savedChildren)element.replaceChildren(...nodes);
        if(savedState.landD!==null)landUnderlay.setAttribute('d',savedState.landD);
        if(savedState.coastD!==null)coastPath.setAttribute('d',savedState.coastD);
        for(const[path,d]of savedState.neutralD)if(d!==null)path.setAttribute('d',d);
        const replacement=svg.querySelector<SVGPathElement>('.hm-coastline-okinawa');if(replacement&&replacement!==okinawaCoast)replacement.remove();
        if(okinawaCoast&&!okinawaCoast.isConnected)coastPath.parentNode?.insertBefore(okinawaCoast,savedState.okinawaCoastNext?.parentNode===coastPath.parentNode?savedState.okinawaCoastNext:coastPath.nextSibling);
        oldLabels.splice(0,oldLabels.length,...savedState.oldLabels);domainLabels.splice(0,domainLabels.length,...savedState.domainLabels);currentLabels.splice(0,currentLabels.length,...savedState.currentLabels);
        staticLabels.clear();for(const[key,labels]of savedState.staticLabels)staticLabels.set(key,labels);
        roadBounds.clear();for(const[key,bounds]of savedState.roadBounds)roadBounds.set(key,bounds);
        oldReady=savedState.oldReady;oldFailed=savedState.oldFailed;domainReady=savedState.domainReady;domainLoading=savedState.domainLoading;currentReady=savedState.currentReady;currentShapesReady=savedState.currentShapesReady;currentFailed=savedState.currentFailed;currentRenderStage=savedState.currentRenderStage;
        labelsDirty=true;lastLabelK=-1;lastLabelCount=-1;
      };
      // A manual refresh is also a recovery action. Abort any in-flight render
      // even when the manifest is unchanged, clear cached history/boundary entries,
      // then rebuild the selected view from fresh no-store versioned requests.
      renderController.abort();
      renderController=new AbortController();
      await clearHistoryCaches();
      setManifest(manifest);
	      refreshToken=String(Date.now());dataGeneration++;currentPromise=null;
      oldShapes.replaceChildren();oldNames.replaceChildren();oldBorders.replaceChildren();oldLabels.length=0;roadBounds.clear();cachedOldPaths=null;
      resetTransientLayers();oldReady=false;oldFailed=false;
      select(previousSelected);view=previousView;selectedRoad=previousRoad;updateSlice();
	      const generation=dataGeneration,jobs:Promise<void>[]=[loadOld(generation)];
      if(key==='2019')jobs.push(ensureCurrent());
      else if(staticGroups.has(key))jobs.push(ensureStaticSlice(key));
      if(domainWasChecked)jobs.push(loadDomains());
      status.textContent=sameManifest?'資料已核對，正在重新整理目前圖層…':'資料版本已核對，正在更新目前圖層…';
      await Promise.all(jobs);
      if(refreshController.signal.aborted)throw new Error('refresh timeout');
      const layerReady=key==='2019'?currentReady&&!currentFailed:staticGroups.has(key)?!!staticGroups.get(key)?.querySelector('.hm-slice-boundary'):true;
      if(!oldReady||oldFailed||!layerReady||(domainWasChecked&&!domainReady))throw new Error('one or more map layers failed to load');
      domainToggle.checked=false;boundaryToggle.checked=true;labelToggle.checked=true;
      if(fullscreen.getAttribute('aria-pressed')==='true')fullscreen.click();
      unbindUserLocation();userLocationMarker.setAttribute('hidden','');userLocationButton.disabled=false;delete userLocationButton.dataset.locationState;userLocationButton.title='定位我目前位置';userLocationButton.setAttribute('aria-label','定位我目前位置');unbindUserLocation=bindUserLocation(userLocationButton,showUserLocation);
      resetTransientLayers();
      select(0);viewport.setView({k:minK,cx:MAP_FRAME.width/2,cy:MAP_FRAME.height/2});updateSlice();
      try{window.sessionStorage.removeItem('hm-pending-year');}catch{}
      setDataStatus(`資料版本：${manifest.version.replace(/^sha256-/,'').slice(0,12)}…｜資料更新：${manifest.updatedAt}`);
      status.textContent='已清除暫存圖層並在原頁面重新載入最新歷史疆界資料。';
    }catch(error){
      if(controller.signal.aborted)return;
      dataVersion=previousVersion;dataUpdatedAt=previousUpdatedAt;refreshToken=previousRefreshToken;
      rollback?.();select(previousSelected);view=previousView;selectedRoad=previousRoad;domainToggle.checked=domainWasChecked;updateSlice();
      console.error('Historical map refresh failed',error);
      setDataStatus(`資料版本：${previousVersion.replace(/^sha256-/,'').slice(0,12)}…｜資料更新：${previousUpdatedAt||'未知'}`);
      status.textContent=refreshController.signal.aborted?'更新逾時，請稍後再試。':!navigator.onLine?'目前離線，更新失敗；恢復連線後可重試。':'歷史疆界資料更新失敗，請稍後再試。';
    }finally{
      window.clearTimeout(timeout);controller.signal.removeEventListener('abort',abortRefresh);refreshSignal=null;dataRefreshing=false;refreshButton.disabled=false;refreshButton.removeAttribute('aria-busy');
    }
  };
  const stopFullscreen=bindAtlasFullscreen(frame,fullscreen,()=>scheduleLayout(true),()=>{}),resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>scheduleLayout()):undefined,onWindowResize=()=>scheduleLayout();resize?.observe(svg);window.addEventListener('resize',onWindowResize);
      const cleanup=()=>{controller.abort();renderController.abort();unbindMapOverlayDismissal();unbindUserLocation();stopFullscreen();resize?.disconnect();viewport.destroy();window.removeEventListener('resize',onWindowResize);if(layoutFrame)window.cancelAnimationFrame(layoutFrame);if(paintFrame)window.cancelAnimationFrame(paintFrame);};mounted.set(root,cleanup);
  // The selected Bakumatsu slice is the only data needed for first paint and the
  // five-circuits view. Other eras remain fully available, but are fetched and
  // converted to SVG only when the user selects them. This prevents 47 boundary
  // requests plus three multi-megabyte GeoJSON parses from competing with startup.
  layout(true);
  let pendingYear:string|null=null;
  try{pendingYear=window.sessionStorage.getItem('hm-pending-year');window.sessionStorage.removeItem('hm-pending-year');}catch{}
  const pendingIndex=pendingYear?SLICES.findIndex(slice=>slice.key===pendingYear):-1;
  select(pendingIndex>=0?pendingIndex:0);void loadOld();
  void loadManifest().then(setManifest).catch(error=>{console.error('Historical map manifest failed',error);dataVersion='legacy';setDataStatus('資料版本資訊暫時無法取得；地圖仍以目前資料載入。');});
}
