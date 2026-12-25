import raw from '../data/world-heritage.json';
import {prefectureByCode} from './regions';
import HERITAGE_LOCATIONS from 'virtual:place-locations/heritage';
import {getPlaceLocationFromData} from './place-locations-ui';

export type HeritageKind = 'cultural' | 'natural';
export interface HeritagePlace {code:string; label:string; labelHans?:string; officialName?:string; unescoComponentId?:string; markerId?:string; lat:number; lon:number; alsoCodes?:string[]; description?:string; mapUrl?:string; sourceUrl?:string; imageRights?:{status:string;note:string}; photo?:HeritagePhoto}
export interface HeritagePhoto {url:string;caption:string;alt:string;author:string;license:string;sourceUrl:string;licenseUrl:string;width:number;height:number;creditLine?:string;creditUrl?:string;attributionNote?:string}
export interface HeritageSite {
  id:string; zh:string; officialName:string; kind:HeritageKind; year:number;
  summary:string; url:string; places:HeritagePlace[]; criteria:string[];
  extensions?:number[]; inscriptionNote?:string; photo?:HeritagePhoto;
}
export interface HeritageData {asOf:string; sites:HeritageSite[]}
export const heritageKindLabel = (kind:HeritageKind) => kind==='natural'?'自然遺產':'文化遺產';
export const heritagePlacePrefectureCodes = (place:HeritagePlace) => [place.code,...(place.alsoCodes??[])];
export const heritagePlaceHasPrefecture = (place:HeritagePlace,code:string) => heritagePlacePrefectureCodes(place).includes(code);

/** Membership comes only from verified components; never infer ownership from proximity. */
export function normalizeHeritageData(input:unknown):HeritageData {
  const data = input as Partial<HeritageData> | null;
  const seen = new Set<string>();
  const sites:HeritageSite[] = [];
  for (const site of Array.isArray(data?.sites)?data.sites:[]) {
    if (!site || !/^\d+$/.test(site.id) || seen.has(site.id) || !site.zh || !site.officialName
      || !['natural','cultural'].includes(site.kind) || !Number.isInteger(site.year) || site.year<1978
      || typeof site.summary!=='string' || !Array.isArray(site.places)) continue;
    let url:URL;
    try {url=new URL(site.url);} catch {continue;}
    if (url.protocol!=='https:' || url.hostname!=='whc.unesco.org' || url.username || url.password) continue;
    const places=site.places.flatMap((place,index)=>{
      if(!place || !prefectureByCode(place.code) || typeof place.label!=='string' || !place.label.trim()
        || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) || place.lat<20 || place.lat>46 || place.lon<122 || place.lon>154) return [];
      const alsoCodes=Array.isArray(place.alsoCodes)?Array.from(new Set(place.alsoCodes.filter(code=>typeof code==='string'&&prefectureByCode(code)&&code!==place.code))):[];
      const location=getPlaceLocationFromData(`heritage-component:${site.id}:${index+1}`,place.label,HERITAGE_LOCATIONS);
      return [{...place,...(alsoCodes.length?{alsoCodes}:{}),...(location&&Number.isFinite(location.latitude)&&Number.isFinite(location.longitude)?{lat:location.latitude,lon:location.longitude}:{})}];
    });
    if (!places.length) continue;
    seen.add(site.id);
    sites.push({...site, url:url.href, places,
      criteria:(Array.isArray(site.criteria)?site.criteria:[]).filter(c=>/^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/.test(c)),
      extensions:(Array.isArray(site.extensions)?site.extensions:[]).filter(year=>Number.isInteger(year)&&year>site.year),
      inscriptionNote:typeof site.inscriptionNote==='string'?site.inscriptionNote:undefined});
  }
  return {asOf:typeof data?.asOf==='string'?data.asOf:'',sites};
}
export const HERITAGE_DATA=normalizeHeritageData(raw);
export const heritageEntryId=(id:string)=>`world-heritage-${id}`;
export const heritageCountyHref=(site:HeritageSite,code:string)=>`/places/${code}/#${heritageEntryId(site.id)}`;
export const heritageMapHref=(site:HeritageSite,code:string,place?:HeritagePlace)=>`/heritage/?site=${site.id}&pref=${code}${place&&site.places.filter(p=>heritagePlaceHasPrefecture(p,code)).length>1?'&place='+site.places.indexOf(place):''}`;
export const heritageGoogleMapsUrl=(place:HeritagePlace)=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.lat},${place.lon}`)}`;
export function heritageSitesForPrefecture(data:HeritageData,code:string):HeritageSite[] {
  return data.sites.filter(site=>site.places.some(place=>heritagePlaceHasPrefecture(place,code)));
}
export function filterHeritageSites(data:HeritageData,kind:string,pref:string,order:string):HeritageSite[] {
  return data.sites.filter(site=>(kind==='all'||site.kind===kind)&&(!pref||site.places.some(place=>heritagePlaceHasPrefecture(place,pref))))
    .sort((a,b)=>(order==='late'?b.year-a.year:a.year-b.year)||Number(a.id)-Number(b.id));
}
