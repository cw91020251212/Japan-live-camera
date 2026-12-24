// @vitest-environment jsdom
import L from 'leaflet';
import type {Feature,Polygon} from 'geojson';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {cameraLabelFits,cameraMetresPerPixel,mountCameraBasemap,type CameraBasemap} from '../src/camera-basemap';
import land from '../src/camera-land.json';

vi.hoisted(()=>Object.defineProperty(SVGSVGElement.prototype,'createSVGRect',{configurable:true,value:()=>({})}));
let container:HTMLDivElement,map:L.Map,basemap:CameraBasemap|undefined;
const miyazaki=()=>land.features.find(f=>f.properties.code==='45')!;
const visibleNames=()=>Array.from(container.querySelectorAll<HTMLElement>('.ma-prefecture-label')).filter(el=>!el.hidden);
const centerMiyazaki=(zoom=10)=>{const [lon,lat]=miyazaki().properties.anchor;map.setView([lat,lon],zoom,{animate:false});};
beforeEach(()=>{
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(600);
  container=document.createElement('div');document.body.append(container);
  map=L.map(container,{zoomAnimation:false,fadeAnimation:false}).setView([35,137],5);
});
afterEach(()=>{basemap?.destroy();basemap=undefined;map.remove();container.remove();vi.restoreAllMocks();});

describe('camera basemap label budgets',()=>{
  it('uses projected rather than latitude-adjusted metres and fractional Leaflet zoom',()=>{
    expect(cameraMetresPerPixel(0)).toBeCloseTo(156543.0339453125);
    expect(cameraMetresPerPixel(8.5)).toBeCloseTo(40075016.69/(256*2**8.5));
  });
  it('requires the complete halo rectangle inside the safe circle, not just width',()=>{
    const mpp=cameraMetresPerPixel(8),center={x:100,y:100},size={x:200,y:200};
    expect(cameraLabelFits(24*mpp,8,center,size,40,30)).toBe(false);
    expect(cameraLabelFits(25*mpp,8,center,size,40,30)).toBe(false); // contact fails closed
    expect(cameraLabelFits(26*mpp,8,center,size,40,30)).toBe(true);
    expect(cameraLabelFits(100*mpp,8,{x:20,y:100},size,40,30)).toBe(false);
    expect(cameraLabelFits(NaN,8,center,size,40,30)).toBe(false);
  });
  it('bundles actual geographic features with finite positive label clearances',()=>{
    expect(land.type).toBe('FeatureCollection');
    expect(land.features).toHaveLength(47);
    expect(new Set(land.features.map(f=>f.properties.code)).size).toBe(47);
    for(const feature of land.features){
      expect(['Polygon','MultiPolygon']).toContain(feature.geometry.type);
      expect(feature.properties.anchor).toHaveLength(2);
      expect(feature.properties.anchor.every(Number.isFinite)).toBe(true);
      expect(feature.properties.clearM).toBeGreaterThan(0);
    }
  });
});

describe('synchronous vector camera basemap',()=>{
  it('adds no tiles or camera movement and preserves keyboard/pan/zoom',()=>{
    centerMiyazaki();const before=map.getCenter(),zoom=map.getZoom();
    const tiles=vi.spyOn(L,'tileLayer'),fetch=vi.spyOn(globalThis,'fetch');
    basemap=mountCameraBasemap(map,undefined,false);
    expect(tiles).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
    expect(map.getCenter()).toEqual(before);expect(map.getZoom()).toBe(zoom);
    for(const handler of [map.dragging,map.keyboard,map.touchZoom,map.scrollWheelZoom,map.doubleClickZoom])expect(handler.enabled()).toBe(true);
    expect(map.getPane('cameraGeography')!.style.zIndex).toBe('250');
    expect(map.getPane('cameraGeographyNames')!.style.zIndex).toBe('410');
    expect(map.getPane('cameraGeography')!.style.pointerEvents).toBe('none');
    expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
    expect(container.querySelectorAll('.leaflet-interactive')).toHaveLength(0);
    const fills=new Set(Array.from(container.querySelectorAll('.ma-camera-land')).map(el=>el.getAttribute('fill')));
    expect(fills.size).toBeGreaterThan(2);
    for(const path of Array.from(container.querySelectorAll<SVGPathElement>('.ma-camera-land'))){
      expect(path.getAttribute('stroke')).toBe('#000000');
      expect(path.getAttribute('stroke-width')).toBe('0.4');
    }
  });
  it('can mount attributed OpenStreetMap streets with visible boundaries and no opaque geography fill',()=>{
    centerMiyazaki();const tiles=vi.spyOn(L,'tileLayer');
    basemap=mountCameraBasemap(map,'45',false,{streetTiles:true});
    expect(container.classList.contains('ma-camera-street-mode')).toBe(true);
    expect(tiles).toHaveBeenCalledWith('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',expect.objectContaining({
      maxZoom:19,attribution:expect.stringContaining('OpenStreetMap'),
    }));
    let streetLayer:L.TileLayer|undefined;
    map.eachLayer(layer=>{if(layer instanceof L.TileLayer)streetLayer=layer;});
    expect(streetLayer).toBeDefined();expect(map.hasLayer(streetLayer!)).toBe(true);
    expect(container.querySelector('.leaflet-control-attribution')?.textContent).toContain('OpenStreetMap');
    expect(container.querySelector('[data-camera-code="45"]')?.getAttribute('fill-opacity')).toBe('0');
    expect(container.querySelector('[data-camera-code="44"]')?.getAttribute('fill-opacity')).toBe('0');
    basemap.destroy();basemap=undefined;
    expect(map.hasLayer(streetLayer!)).toBe(false);
  });
  it('switches between streets and prefecture colour blocks without moving the map',()=>{
    centerMiyazaki();
    const before=map.getCenter(),zoom=map.getZoom(),tiles=vi.spyOn(L,'tileLayer');
    basemap=mountCameraBasemap(map,'45',false,{streetTiles:true});
    expect(container.querySelector('[data-camera-code="44"]')?.getAttribute('fill-opacity')).toBe('0');
    basemap.setStreetTiles(false);
    expect(map.getCenter()).toEqual(before);expect(map.getZoom()).toBe(zoom);
    expect(container.classList.contains('ma-camera-street-mode')).toBe(false);
    expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
    expect(container.querySelector('[data-camera-code="44"]')?.getAttribute('fill-opacity')).toBe('1');
    basemap.setStreetTiles(true);
    expect(tiles).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-camera-code="44"]')?.getAttribute('fill-opacity')).toBe('0');
    expect(container.classList.contains('ma-camera-street-mode')).toBe(true);
  });
  it('shows useful default Miyazaki names even without any camera layers',()=>{
    centerMiyazaki();basemap=mountCameraBasemap(map,'45',false);
    const label=container.querySelector<HTMLElement>('.ma-prefecture-label[data-code="45"]')!;
    expect(label.hidden).toBe(false);expect(label.textContent).toBe('宮崎');
    expect(label.getAttribute('aria-label')).toBe('宮崎縣，目前查看');
    expect(label.getAttribute('role')).toBe('img');expect(label.hasAttribute('tabindex')).toBe(false);
    expect(container.querySelector('.ma-prefecture-labels')!.getAttribute('aria-hidden')).toBeNull();
  });
  it('omits too-dense national names and labels outside the viewport',()=>{
    map.setView([35,137],4,{animate:false});basemap=mountCameraBasemap(map,undefined,false);
    expect(visibleNames().length).toBeLessThan(10);
    map.setView([0,0],10,{animate:false});expect(visibleNames()).toHaveLength(0);
  });
  it('hides only coarse selected geometry on detail success and restores its teal highlight',()=>{
    centerMiyazaki();basemap=mountCameraBasemap(map,'45',false);
    const selected=container.querySelector('.ma-camera-land.is-selected')!;
    expect(selected.getAttribute('stroke')).toBe('#006d72');expect(selected.getAttribute('stroke-width')).toBe('2.75');
    expect(selected.getAttribute('fill')).toBe(`url(#camera-pref-gradient-${miyazaki().properties.color})`);
    const other=container.querySelector('.ma-camera-land:not(.is-selected)')!;
    expect(other.getAttribute('fill')).toBe('#fcfcf8');
    basemap.setSelectedDetail(true);expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(46);
    expect(container.querySelector('.ma-camera-land.is-selected')).toBeNull();expect(other.isConnected).toBe(true);
    expect(container.querySelector<HTMLElement>('.ma-prefecture-label[data-code="45"]')!.hidden).toBe(false);
    basemap.setSelectedDetail(true);basemap.setSelectedDetail(false);
    expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
    expect(container.querySelector('.ma-camera-land.is-selected')!.getAttribute('stroke')).toBe('#006d72');
  });
  it('substitutes context coordinates in the same painted path and restores bundled coordinates',()=>{
    centerMiyazaki();basemap=mountCameraBasemap(map,'45',false);
    const path=container.querySelector('[data-camera-code="44"]')!;
    const fill=path.getAttribute('fill');
    let polygon:L.Polygon|undefined;
    map.eachLayer(layer=>{if(layer instanceof L.Polygon && layer.feature?.properties.code==='44')polygon=layer;});
    const original=JSON.stringify(polygon!.getLatLngs());
    const feature:Feature<Polygon>={type:'Feature',properties:{code:'44'},geometry:{type:'Polygon',coordinates:[[[131,32],[132,32],[132,33],[131,33],[131,32]]]}};
    basemap.setContextGeometry('44',feature);
    expect(container.querySelector('[data-camera-code="44"]')).toBe(path);
    expect(path.getAttribute('data-camera-resolution')).toBe('detail');
    expect(path.getAttribute('fill')).toBe(fill);expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
    expect(JSON.stringify(polygon!.getLatLngs())).not.toBe(original);
    basemap.setContextGeometry('44',null);
    expect(JSON.stringify(polygon!.getLatLngs())).toBe(original);
    expect(path.getAttribute('data-camera-resolution')).toBe('bundled');
    basemap.setContextGeometry('44',{...feature,properties:{code:'46'}});
    expect(JSON.stringify(polygon!.getLatLngs())).toBe(original);
    basemap.setContextGeometry('45',{...feature,properties:{code:'45'}});
    expect(container.querySelector('[data-camera-code="45"]')!.getAttribute('data-camera-resolution')).toBe('bundled');
    basemap.setContextGeometry('99',feature);
    expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
  });
  it.each(['ma-camera-marker','marker-cluster'])('culls names close to visible %s DOM bounds and refreshes after filtering',className=>{
    centerMiyazaki();
    const marker=L.marker(map.getCenter(),{icon:L.divIcon({className,iconSize:[48,48]})}).addTo(map);
    vi.spyOn(marker.getElement()!,'getBoundingClientRect').mockReturnValue({left:376,right:424,top:276,bottom:324,width:48,height:48,x:376,y:276,toJSON:()=>({})});
    basemap=mountCameraBasemap(map,'45',false);
    const label=container.querySelector<HTMLElement>('.ma-prefecture-label[data-code="45"]')!;
    expect(label.hidden).toBe(true);
    marker.remove();basemap.refreshLabels();expect(label.hidden).toBe(false);
  });
  it('toggles fixed px names without changing the map and hides expensive layout during motion',()=>{
    centerMiyazaki();basemap=mountCameraBasemap(map,'45',false);
    const before=map.getCenter(),zoom=map.getZoom(),rect=vi.spyOn(container,'getBoundingClientRect');
    basemap.setLargeNames(true);expect(container.querySelector('.ma-prefecture-labels')!.classList.contains('is-large')).toBe(true);
    expect(map.getCenter()).toEqual(before);expect(map.getZoom()).toBe(zoom);
    rect.mockClear();map.fire('movestart');
    for(let i=0;i<20;i++){map.fire('move');basemap.refreshLabels();}
    expect(rect).not.toHaveBeenCalled();expect(container.querySelector<HTMLElement>('.ma-prefecture-labels')!.hidden).toBe(true);
    map.fire('moveend');expect(rect).toHaveBeenCalledTimes(1);expect(container.querySelector<HTMLElement>('.ma-prefecture-labels')!.hidden).toBe(false);
  });
  it('cleans layers/listeners, supports remount, and makes destroyed setters harmless',()=>{
    centerMiyazaki();const baseline:L.Layer[]=[];map.eachLayer(layer=>baseline.push(layer));
    const on=vi.spyOn(map,'on'),off=vi.spyOn(map,'off');
    basemap=mountCameraBasemap(map,'45',false);const first=basemap;
    for(let i=0;i<10;i++){map.fire('movestart');map.fire('moveend');}
    expect(on.mock.calls.filter(args=>String(args[0])==='movestart zoomstart')).toHaveLength(1);
    basemap=mountCameraBasemap(map,'45',true);
    expect(container.querySelectorAll('.ma-prefecture-labels')).toHaveLength(1);
    expect(container.querySelectorAll('.ma-camera-land')).toHaveLength(47);
    first.destroy();first.setLargeNames(false);first.setSelectedDetail(true);first.refreshLabels();
    expect(container.querySelector('.ma-prefecture-labels')!.classList.contains('is-large')).toBe(true);
    basemap.destroy();basemap.destroy();
    const remaining:L.Layer[]=[];map.eachLayer(layer=>remaining.push(layer));expect(remaining).toEqual(baseline);
    expect(container.querySelector('.ma-prefecture-labels')).toBeNull();expect(container.classList.contains('ma-camera-basemap')).toBe(false);
    expect(off.mock.calls.filter(args=>String((args as unknown[])[0])==='movestart zoomstart')).toHaveLength(2);
  });
  it('keeps CSS names readable and fixed-size with no pointer interception',()=>{
    const css=readFileSync('src/camera-basemap.css','utf8');
    expect(css).toContain('background: #e2f0f5');expect(css).toContain('font-size: 16px');expect(css).toContain('font-size: 24px');
    expect(css).toContain('pointer-events: none !important');expect(css).toContain('line-height: 1.25');
    expect(css).not.toMatch(/font-size:\s*(?:\d+rem|\d+vw)/);
  });
});
