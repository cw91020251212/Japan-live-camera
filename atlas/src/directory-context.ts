import type {Prefecture} from './regions';

const areas = new Set(['north','kanto','chubu','kansai','chugoku','shikoku','kyushu']);
export const chapterOf = (pref:Prefecture) => ['hokkaido','tohoku'].includes(pref.regionId)?'north':pref.regionId;
/** Only carry a known chapter and a small human-entered directory search, never arbitrary parameters. */
export function directoryContext(params:URLSearchParams):URLSearchParams {
  const kept=new URLSearchParams(),area=params.get('area'),find=params.get('find')?.trim().slice(0,64);
  if(area&&areas.has(area))kept.set('area',area);
  if(find)kept.set('find',find);
  return kept;
}
export function prefectureAtlasHref(pref:Prefecture|undefined,params:URLSearchParams):string {
  const query=new URLSearchParams(pref?{pref:pref.code}:{});
  directoryContext(params).forEach((value,key)=>query.set(key,value));
  return `/prefecture-map${query.size?'?'+query:''}`;
}
export function backToDirectory(pref:Prefecture|undefined,params:URLSearchParams):string {
  const kept=directoryContext(params), query=new URLSearchParams({area:kept.get('area')||(pref?chapterOf(pref):'north')});
  if(kept.has('find'))query.set('find',kept.get('find')!);
  return `/?${query}#regions`;
}
export function backToPlace(pref:Prefecture,params:URLSearchParams):string {
  const kept=directoryContext(params).toString();
  return `/places/${pref.code}${kept?'?'+kept:''}`;
}
