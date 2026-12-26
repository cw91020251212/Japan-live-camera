// @vitest-environment jsdom
import L from 'leaflet';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountMap} from '../src/map-page';
import {PREFECTURES} from '../src/regions';
import type {Catalog} from '../src/catalog';
import scenePhotoBindings from '../data/camera-scene-photos.json';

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
    expect(map.options).toMatchObject({touchZoom:true,doubleClickZoom:true,scrollWheelZoom:true,dragging:true,keyboard:true,zoomSnap:0.25,zoomDelta:1,minZoom:3,maxZoom:18});
    for(const handler of [map.touchZoom,map.doubleClickZoom,map.scrollWheelZoom,map.dragging,map.keyboard])expect(handler.enabled()).toBe(true);
    map.setView([35.7,139.7],8,{animate:false});
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-in')!.click();
    expect(map.getZoom()).toBe(9);
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-out')!.click();
    expect(map.getZoom()).toBe(8);
    const expectedTitle=scope==='county'?'東京都':scope==='empty county'?'青森縣':'LIVE CAM';
    expect(root.querySelector('.ma-prefecture-picker-label')?.textContent).toBe(expectedTitle);
    expect(root.querySelector('.ma-map-cue')?.textContent).not.toContain('固定編號對應來源座標');
    expect(root.querySelector('.ma-map-cue')?.textContent).not.toContain('同一座標多鏡頭會列出成員');
    expect(root.querySelector('.ma-map-cue svg path')).not.toBeNull();
    expect(root.querySelector('.ma-map-canvas')?.getAttribute('aria-label')).toContain('雙指縮放');
    expect(root.querySelector('.ma-map-canvas')?.getAttribute('aria-describedby')?.split(/\s+/)).toContain('camera-map-cue');
  });
  it('draws local prefecture geometry and working cameras over the attributed street map',()=>{
    const maps=vi.spyOn(L,'map');
    const tiles=vi.spyOn(L,'tileLayer');
    mountMap(root,catalog,'all',null);
    const map=maps.mock.results[0].value as L.Map;
    expect(tiles).toHaveBeenCalledWith('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',expect.objectContaining({
      maxZoom:19,attribution:expect.stringContaining('OpenStreetMap'),
    }));
    let streetLayer:L.TileLayer|undefined;map.eachLayer(layer=>{if(layer instanceof L.TileLayer)streetLayer=layer;});
    expect(streetLayer).toBeDefined();
    expect(root.querySelector('.leaflet-control-attribution')?.textContent).toContain('OpenStreetMap');
    const polygons:L.Polygon[]=[];map.eachLayer(layer=>{if(layer instanceof L.Polygon)polygons.push(layer);});
    expect(polygons).toHaveLength(47);
    map.setView([35.7,139.7],8,{animate:false});
    root.querySelector<HTMLAnchorElement>('.leaflet-control-zoom-in')!.click();expect(map.getZoom()).toBe(9);
    expect(root.querySelector('.ma-map-count')?.textContent).toContain('1 個鏡頭');
    expect(root.querySelector('.ma-live-cam-total')?.textContent).toBe('(1)');
    root.querySelector<HTMLElement>('.ma-camera-marker')!.click();
    expect(root.querySelector<HTMLElement>('.ma-camera-card')!.hidden).toBe(true);
    expect(root.querySelector('.ma-pin-summary')?.textContent).toContain('東京');
    expect(root.querySelector('.ma-pin-summary .ma-pin-thumbnail')).toBeNull();
    expect(root.querySelector('.ma-pin-heading')?.classList.contains('has-thumbnail')).toBe(false);
    expect(root.querySelector('.ma-pin-open-details')?.textContent).toContain('查看完整鏡頭資料');
    expect(map.getZoom()).toBeGreaterThanOrEqual(14);
  });
  it('只為已有核實場景相片的 LIVE CAM 顯示小型縮圖，載入失敗時收起圖片欄',()=>{
    const binding=scenePhotoBindings[0];
    const name=binding.ids[0].slice(binding.ids[0].indexOf(':')+1);
    const camera={...catalog.cameras[0],id:binding.ids[0],name,place:'部瀨名',latitude:26.212365,longitude:127.680975};
    mountMap(root,{...catalog,cameras:[camera]},'all',null);
    root.querySelector<HTMLElement>('.ma-camera-marker')!.click();
    const heading=root.querySelector<HTMLElement>('.ma-pin-heading')!,image=heading.querySelector<HTMLImageElement>('.ma-pin-thumbnail')!;
    expect(image.getAttribute('src')).toContain(`photos/camera-scenes/${binding.file}`);
    expect(image.width).toBe(56);expect(image.height).toBe(42);expect(image.loading).toBe('lazy');
    expect(image.alt).toContain(`${binding.caption}（參考相片，非即時畫面）`);
    expect(heading.classList.contains('has-thumbnail')).toBe(true);
    image.dispatchEvent(new Event('error'));
    expect(heading.querySelector('.ma-pin-thumbnail')).toBeNull();
    expect(heading.classList.contains('has-thumbnail')).toBe(false);
  });
  it('returns from camera details centered on the exact numbered pin without reopening its summary popup',async()=>{
    const maps=vi.spyOn(L,'map');mountMap(root,catalog,'all',null);
    const map=maps.mock.results[0].value as L.Map;
    root.querySelector<HTMLElement>('.ma-camera-marker')!.click();
    expect(root.querySelector('.ma-pin-summary')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.ma-pin-open-details')!.click();
    root.querySelector<HTMLButtonElement>('.ma-card-return-map')!.click();
    await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    expect(map.getCenter().lat).toBeCloseTo(35.7,4);
    expect(map.getCenter().lng).toBeCloseTo(139.7,4);
    expect(root.querySelector('.leaflet-popup')).toBeNull();
    expect(root.querySelector<HTMLElement>('.ma-camera-marker')!.classList.contains('ma-marker-selected')).toBe(true);
  });
  it.each(['blank map','summary close button'] as const)('%s closes the LIVE CAM summary and recenters the selected camera',async closeVia=>{
    const maps=vi.spyOn(L,'map');mountMap(root,catalog,'all',null);
    const map=maps.mock.results[0].value as L.Map;
    root.querySelector<HTMLElement>('.ma-camera-marker')!.click();
    let marker:L.Marker|undefined;map.eachLayer(layer=>{if(layer instanceof L.Marker)marker=layer;});
    expect(marker?.getPopup()?.options).toMatchObject({autoPan:true,autoPanPaddingTopLeft:[8,56],autoPanPaddingBottomRight:[56,8]});
    map.setView([33,130],7,{animate:false});
    if(closeVia==='blank map')map.fire('click',{latlng:L.latLng(33,130)});
    else{
      root.querySelector<HTMLAnchorElement>('.leaflet-popup-close-button')!.click();
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
    }
    expect(map.getCenter().lat).toBeCloseTo(35.7,4);
    expect(map.getCenter().lng).toBeCloseTo(139.7,4);
    expect(root.querySelector('.leaflet-popup')).toBeNull();
    expect(root.querySelector<HTMLImageElement>('.ma-camera-marker')?.classList.contains('ma-marker-selected')).toBe(true);
    expect(readFileSync('src/map-page.css','utf8')).toContain('width:34px;height:34px');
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
    expect(workspace).toContain('border: 0; border-radius: 0');
    expect(workspace).toContain('@media (max-width: 760px)');
    expect(workspace).toContain('flex-direction: column; align-items: stretch; justify-content: center');
    expect(workspace).toContain('outline: 2px solid #a95919');
    expect(readFileSync('index.html','utf8')).not.toMatch(/user-scalable|maximum-scale/);
  });
  it('keeps the open map toolbox interactive instead of routing away from the map',()=>{
    mountMap(root,catalog,'all',null);
    const toolbox=root.querySelector<HTMLDetailsElement>('.ma-toolbox')!;
    toolbox.querySelector('summary')!.click();
    expect(toolbox.open).toBe(true);
    const imageFilter=root.querySelector<HTMLButtonElement>('.ma-image-filter')!;
    imageFilter.click();
    expect(imageFilter.getAttribute('aria-pressed')).toBe('true');
    expect(toolbox.open).toBe(true);
    root.querySelector<HTMLButtonElement>('.ma-tools-done')!.click();
    expect(toolbox.open).toBe(false);
  });
});
