import { REGIONS, prefectureByCode } from './regions';
import type { Category } from './classify';
// No account identifiers, Google cookies, auth tokens or original media URLs are stored.
const DATA = 'machi-atlas.preferences.v1';
const PAUSE = 'machi-atlas.memory.paused.v1';
const YT = 'machi-atlas.youtube.open-mode.v1';
const regions: Set<string> = new Set(['all', ...REGIONS.map(x=>x.id)]);
const categories: Set<string> = new Set(['all','road','tourism','weather','other']);
type Filter = {category:Category|'all';imagesOnly:boolean};
type Mode = 'ask'|'image'|'official';
type Last = {region:string;cameraId:string|null;prefCode?:string};
// Keep the original storage tokens: 'large' is today's middle, 'xl' the largest.
export type ReadingSize = 'small'|'large'|'xl';
export type GallerySeason = 'all'|'fuji'|'spring'|'summer'|'autumn'|'winter';
type State = {gallerySeason?:GallerySeason;galleryPaused?:boolean;last?:Last;filters?:Record<string,Filter>;sources?:Record<string,Mode>;view?:'grid'|'list';readingSize?:ReadingSize;largeMapLabels?:boolean;viewedContent?:string[]};
export function getLargeMapLabels():boolean {return read().largeMapLabels!==false;}
export function saveLargeMapLabels(on:boolean):boolean {return change(s=>{s.largeMapLabels=on;});}
export function normalizeReadingSize(value:unknown):ReadingSize {return value==='small'||value==='xl'?value:'large';}
export function getReadingSize():ReadingSize {return normalizeReadingSize(read().readingSize);}
export function saveReadingSize(size:ReadingSize):boolean {return change(s=>{s.readingSize=normalizeReadingSize(size);});}
const own=(x:object,key:string)=>Object.prototype.hasOwnProperty.call(x,key);
function object(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x);}
// Some upstream IDs contain an entire publisher title (occasionally a URL).
// Keep a deterministic lookup key locally, never that free-form text.
export function rememberedCameraKey(id:string):string {
  if(/^[a-z0-9_-]{1,64}$/i.test(id)||/^cam:[0-9a-f]{16}$/.test(id))return id;
  let h=0xcbf29ce484222325n;
  for(let i=0;i<id.length;i++)h=BigInt.asUintN(64,(h^BigInt(id.charCodeAt(i)))*0x100000001b3n);
  return 'cam:'+h.toString(16).padStart(16,'0');
}
export function memoryEnabled():boolean {try{return window.localStorage.getItem(PAUSE)!=='yes';}catch{return false;}}
function read():State {try {
  if(!memoryEnabled())return {};const raw=JSON.parse(window.localStorage.getItem(DATA)||'{}');if(!object(raw))return {};
  if(object(raw.last)&&typeof raw.last.cameraId==='string'){
    const old=raw.last.cameraId,key=old.length<=2048?rememberedCameraKey(old):null;
    if(key!==old){raw.last.cameraId=key;try{window.localStorage.setItem(DATA,JSON.stringify(raw));}catch{/* Read-only storage: still resolve the old selection. */}}
  }
  return raw as State;
}catch{return {};}}
function change(fn:(s:State)=>void):boolean {if(!memoryEnabled())return false;try{const state=read();fn(state);window.localStorage.setItem(DATA,JSON.stringify(state));return true;}catch{return false;}}
export function clearMemory():boolean {try{const store=window.localStorage;store.removeItem(DATA);store.removeItem(YT);return true;}catch{return false;}}
export function setMemoryEnabled(on:boolean):boolean {try{if(on)window.localStorage.removeItem(PAUSE);else {window.localStorage.setItem(PAUSE,'yes');return clearMemory();}return true;}catch{return false;}}
function scopedPref(region:string,code:unknown):{prefCode?:string} {
  if(typeof code!=='string')return {};
  const pref=prefectureByCode(code);
  return pref?.regionId===region?{prefCode:pref.code}:{};
}
export function rememberMap(region:string,cameraId:string|null,prefCode?:string):void {
  if(!regions.has(region))return;
  change(s=>{s.last={region,cameraId:typeof cameraId==='string'&&cameraId.length<=2048?rememberedCameraKey(cameraId):null,...scopedPref(region,prefCode)};});
}
export function lastMap():Last|null {
  const v=read().last;
  if(!v||!regions.has(v.region)||!(v.cameraId===null||typeof v.cameraId==='string'&&v.cameraId.length<=2048))return null;
  return {region:v.region,cameraId:v.cameraId,...scopedPref(v.region,v.prefCode)};
}
export function lastFilters(region:string):Filter {const filters=read().filters;const v=regions.has(region)&&object(filters)&&own(filters,region)?filters[region]:null;return v&&categories.has(v.category)&&typeof v.imagesOnly==='boolean'?{category:v.category,imagesOnly:v.imagesOnly}:{category:'all',imagesOnly:false};}
export function setFilters(region:string,category:Filter['category'],imagesOnly:boolean):void {if(!regions.has(region)||!categories.has(category))return;change(s=>{s.filters=object(s.filters)?s.filters:{};s.filters[region]={category,imagesOnly:!!imagesOnly};});}
function keyFor(host:string):string|null {const normalized=host.trim().toLowerCase();return /^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]+$/.test(normalized)?normalized:null;}
export function sourceMode(host:string):Mode {const k=keyFor(host),table=read().sources;if(!k||!object(table)||!own(table,k))return 'ask';const value=table[k];return value==='image'||value==='official'?value:'ask';}
export function setSourceMode(host:string,mode:Mode):boolean {const k=keyFor(host);if(!k||!['ask','image','official'].includes(mode))return false;return change(s=>{s.sources=object(s.sources)?s.sources:{};if(mode==='ask')delete s.sources[k];else s.sources[k]=mode;});}
export function lastView():'list'|'grid'{return read().view==='list'?'list':'grid';}
export function saveView(view:'list'|'grid'):void{change(s=>{s.view=view;});}

const contentGroups=new Set(['prefecture','mountain','heritage']);
const contentToken=(group:string,id:string):string|null=>contentGroups.has(group)&&/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(id)?`${group}:${id}`:null;
function viewedTokens():string[]{const values=read().viewedContent;return Array.isArray(values)?values.filter((value):value is string=>typeof value==='string'&&/^(prefecture|mountain|heritage):[a-z0-9][a-z0-9_-]{0,95}$/i.test(value)):[];}
export function isContentViewed(group:string,id:string):boolean{const token=contentToken(group,id);return !!token&&viewedTokens().includes(token);}
export function countViewedContent(group:string,ids:readonly string[]):number{return ids.filter(id=>isContentViewed(group,id)).length;}
export function markContentViewed(group:string,id:string):boolean{
  const token=contentToken(group,id);if(!token)return false;
  let changed=false;
  const saved=change(state=>{const values=viewedTokens();if(values.includes(token))return;state.viewedContent=[...values.slice(-2999),token];changed=true;});
  if(saved&&changed)window.dispatchEvent(new CustomEvent('atlas-memory-change',{detail:{contentViewed:token}}));
  return saved;
}

export function getGalleryPreferences(): {season:GallerySeason; paused:boolean} {
  const state=read();
  const season=state.gallerySeason;
  return { season: season==='fuji'||season==='spring'||season==='summer'||season==='autumn'||season==='winter'?season:'all', paused:state.galleryPaused===true };
}
export function saveGallerySeason(season:GallerySeason):boolean {return change(state=>{state.gallerySeason=season;});}
export function saveGalleryPaused(paused:boolean):boolean {return change(state=>{state.galleryPaused=paused;});}
