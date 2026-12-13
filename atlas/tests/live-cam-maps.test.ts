// @vitest-environment jsdom
import L from 'leaflet';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountMap} from '../src/map-page';
import {PREFECTURES} from '../src/regions';
import type {Catalog} from '../src/catalog';

vi.hoisted(()=>Object.defineProperty(SVGSVGElement.prototype,'createSVGRect',{configurable:true,value:()=>({})}));
const catalog:Catalog={cameras:[{id:'tokyo',name:'東京鏡頭',place:'東京',prefectureJa:'東京都',prefectureZh:'東京都',regionId:'kanto',category:'weather',kind:'link',latitude:35.7,longitude:139.7,pageUrl:'https://example.jp/camera',mediaUrl:null,embedUrl:null,provider:'測試來源',refreshSeconds:null,hidden:false}],doors:[]};
let root:HTMLElement;
beforeEach(()=>{localStorage.clear();history.replaceState(null,'','/map/all');root=document.createElement('main');document.body.append(root);vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(320);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(400);});
afterEach(async()=>{root.replaceChildren();await Promise.resolve();root.remove();vi.restoreAllMocks();});

describe('camera map gesture contract',()=>{
  it.each(['national','regional','county','empty county'] as const)('explicitly enables pinch, double click, wheel, pan and keyboard with visible +/- for %s',scope=>{
    const spy=vi.spyOn(L,'map');
    const pref=scope==='county'?PREFECTURES.find(p=>p.code==='13'):scope==='empty county'?PREFECTURES.find(p=>p.code==='02'):undefined;
    mountMap(root,catalog,scope==='national'?'all':scope==='empty county'?'tohoku':'kanto',null,pref);
    const map=spy.mock.results[0].value as L.Map;
    expect(map.options).toMatchObject({touchZoom:true,doubleClickZoom:true,scrollWheelZoom:true,dragging:true,keyboard:true,zoomSnap:0,zoomDelta:1,minZoom:3,maxZoom:18});
    for(const handler of [map.touchZoom,map.doubleClickZoom,map.scrollWheelZoom,map.dragging,map.keyboard])expect(handler.enabled()).toBe(true);
    map.setView([35.7,139.7],8,{animate:false});
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-in')!.click();
    expect(map.getZoom()).toBe(9);
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-out')!.click();
    expect(map.getZoom()).toBe(8);
    expect(root.querySelector('.ma-map-cue')?.textContent).toContain('LIVE CAM');
    expect(root.querySelector('.ma-map-cue')?.textContent).toContain('固定編號對應來源座標');
    expect(root.querySelector('.ma-map-cue')?.textContent).toContain('同一座標多鏡頭會列出成員');
    expect(root.querySelector('.ma-map-cue svg path')).not.toBeNull();
    expect(root.querySelector('.ma-map-canvas')?.getAttribute('aria-label')).toContain('雙指縮放');
    expect(root.querySelector('.ma-map-canvas')?.getAttribute('aria-describedby')?.split(/\s+/)).toContain('camera-map-cue');
  });
  it('draws local prefecture geometry and working cameras without creating any tile layer',()=>{
    const maps=vi.spyOn(L,'map');
    const tiles=vi.spyOn(L,'tileLayer').mockImplementation(()=>{throw new Error('No street map service');});
    mountMap(root,catalog,'all',null);
    const map=maps.mock.results[0].value as L.Map;
    expect(tiles).not.toHaveBeenCalled();
    expect(root.querySelectorAll('img.leaflet-tile')).toHaveLength(0);
    const polygons:L.Polygon[]=[];map.eachLayer(layer=>{if(layer instanceof L.Polygon)polygons.push(layer);});
    expect(polygons).toHaveLength(47);
    map.setView([35.7,139.7],8,{animate:false});
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-in')!.click();expect(map.getZoom()).toBe(9);
    expect(root.querySelector('.ma-map-count')?.textContent).toContain('1 個鏡頭');
    root.querySelector<HTMLElement>('.ma-camera-marker')!.click();
    expect(root.querySelector<HTMLElement>('.ma-camera-card')!.hidden).toBe(true);
    expect(root.querySelector('.ma-pin-summary')?.textContent).toContain('東京');
    expect(root.querySelector('.ma-pin-open-details')?.textContent).toContain('查看完整鏡頭資料');
    expect(map.getZoom()).toBeGreaterThanOrEqual(14);
  });
  it('does not present a dead canvas as an interactive map after runtime initialization failure',()=>{
    vi.spyOn(L,'map').mockImplementation(()=>{throw Error('simulated Leaflet runtime failure');});
    vi.spyOn(console,'error').mockImplementation(()=>{});mountMap(root,catalog,'all',null);
    expect(root.querySelector<HTMLElement>('.ma-map-canvas')!.hidden).toBe(true);
    expect(root.querySelector('.ma-map-cue')?.textContent).toContain('互動地圖暫不可用');
    expect(root.querySelector('.ma-map-alert')?.textContent).toContain('地圖無法初始化');
    expect(root.querySelector<HTMLElement>('.ma-search-drawer')!.hidden).toBe(false);
    expect(root.querySelector('.ma-result-button')).not.toBeNull();
  });
  it('keeps camera discovery distinct from the geography picker and preserves page-zoom accessibility',()=>{
    const home=readFileSync('src/home.ts','utf8'),main=readFileSync('src/main.ts','utf8'),css=readFileSync('src/live-cam.css','utf8'),workspace=readFileSync('src/map-workspace.css','utf8');
    expect(home).toContain('aria-label="LIVE CAM 全國鏡頭地圖"');expect(home).toContain("icon('video',24)");
    expect(main).toContain('aria-label="LIVE CAM 全國鏡頭地圖"');
    expect(css).toContain('.home-main .hero-inner .home-start .home-map-entry');expect(css).toContain('flex-wrap: wrap');
    expect(workspace).toContain('min-height: 240px');expect(workspace).toContain('width: 32px; min-width: 32px; max-width: 32px');
    expect(readFileSync('index.html','utf8')).not.toMatch(/user-scalable|maximum-scale/);
  });
});
