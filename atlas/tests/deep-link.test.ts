// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import type {Catalog} from '../src/catalog';
// Leaflet 1.9.4 probes this SVG method, omitted by jsdom despite its SVG DOM.
vi.hoisted(()=>{Object.defineProperty(SVGSVGElement.prototype,'createSVGRect',{configurable:true,value:()=>({})});});
import {mountMap} from '../src/map-page';
import {search,mapHref} from '../src/ui';
import {resolveAtlasRoute} from '../src/place-route';
import {PREFECTURES} from '../src/regions';
import {mountFeaturedCovers} from '../src/featured-covers';
const catalog:Catalog=JSON.parse(readFileSync('public/catalog.json','utf8'));
let root:HTMLElement;
beforeEach(()=>{localStorage.clear();document.body.innerHTML='<main></main>';root=document.querySelector('main')!;history.replaceState(null,'','/map/kanto');vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(990);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(610)});
afterEach(()=>{root.remove();vi.restoreAllMocks()});
describe('real catalog to interactive map',()=>{
 it('mounts a Leaflet map and clusters real points, then opens a searched camera and its panorama at source coordinates',()=>{
 const item=search(catalog.cameras,'新宿').find(c=>c.regionId==='kanto')!;const href=new URL(mapHref(item),location.origin);history.replaceState(null,'',href.pathname+href.search);const route=resolveAtlasRoute(href.pathname,href.searchParams);expect(route.kind).toBe('map');if(route.kind!=='map')throw Error('map route');mountMap(root,catalog,route.region,href.searchParams.get('camera'),route.pref);
 expect(href.searchParams.get('pref')).toBe('13');expect(root.querySelector('.ma-prefecture-map')).toBeTruthy();
 expect(root.querySelector('.leaflet-map-pane')).toBeTruthy();expect(root.querySelector('.ma-camera-card')?.textContent).toContain(item.place);
 const a=Array.from(root.querySelectorAll<HTMLAnchorElement>('.ma-camera-card a')).find(a=>a.href.includes('map_action=pano'));expect(a).toBeTruthy();expect(new URL(a!.href).searchParams.get('viewpoint')).toBe(`${item.latitude},${item.longitude}`);expect(a!.target).toBe('_blank');
 });
 it('links searchable and featured cameras to their exact known prefecture with encoded, lossless IDs',()=>{
   for(const query of ['新宿','北海道','富士山']){
     const camera=search(catalog.cameras,query).find(c=>PREFECTURES.some(p=>p.regionId===c.regionId&&p.ja===c.prefectureJa))!;
     const url=new URL(mapHref(camera),location.origin),pref=PREFECTURES.find(p=>p.regionId===camera.regionId&&p.ja===camera.prefectureJa)!;
     expect(url.pathname).toBe(`/map/${pref.regionId}`);expect(url.searchParams.get('pref')).toBe(pref.code);expect(url.searchParams.get('camera')).toBe(camera.id);
   }
   mountFeaturedCovers(root,catalog);
   const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid a')).filter(link=>new URL(link.href).searchParams.has('camera'));expect(links).toHaveLength(14);
   expect(root.querySelector('.featured-fuji-card > summary .featured-caption strong')?.textContent).toBe('富士山');
   for(const link of links){const url=new URL(link.href),camera=catalog.cameras.find(c=>c.id===url.searchParams.get('camera'))!;expect(url.searchParams.get('pref')).toBe(PREFECTURES.find(p=>p.regionId===camera.regionId&&p.ja===camera.prefectureJa)?.code);}
   const camera=search(catalog.cameras,'新宿')[0],id='raw / & ? # <鏡頭> "';
   const safe=mapHref({...camera,id});expect(safe).not.toContain('<鏡頭>');expect(new URL(safe,location.origin).searchParams.get('camera')).toBe(id);
   for(const unknown of [{...camera,prefectureJa:'東京都周邊'},{...camera,regionId:'chubu' as const,prefectureJa:'東京都'}])expect(new URL(mapHref(unknown),location.origin).searchParams.has('pref')).toBe(false);
 });
 it('does not embed external media without a click; activation and closing control its lifecycle',()=>{
 const c=catalog.cameras.find(c=>c.kind==='video'&&c.regionId==='kanto'&&!c.hidden)!;mountMap(root,catalog,'kanto',c.id);expect(root.querySelector('iframe')).toBeNull();root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();expect(root.querySelector('iframe')?.src).toContain('youtube');root.querySelector<HTMLButtonElement>('.ma-card-header button')!.click();expect(root.querySelector('iframe')).toBeNull();
 });
 it('renders fixed numbered location pins nationwide and lists official doors separately',()=>{
 history.replaceState(null,'','/map/all');mountMap(root,catalog,'all',null);expect(root.querySelectorAll('.ma-camera-marker').length).toBeGreaterThan(0);expect(root.querySelector('.ma-camera-marker .ma-marker-dot')?.textContent).toMatch(/^\d{3}$/);root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();expect(root.querySelectorAll('.ma-door-item')).toHaveLength(catalog.doors.filter(d=>!d.hidden).length);expect(root.querySelector('.ma-map-count')?.textContent).toContain(String(catalog.cameras.filter(c=>!c.hidden).length));
 });
});
