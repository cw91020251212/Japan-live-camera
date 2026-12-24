export const MOUNTAIN_ENRICHMENT_IDS=Object.freeze(Array.from({length:100},(_,index)=>`m${String(index+1).padStart(3,'0')}`));

type JsonRecord=Record<string,unknown>;
type FetchResponse={ok:boolean;status:number;json:()=>Promise<unknown>};
type Fetcher=(url:string)=>Promise<FetchResponse>;

function isRecord(value:unknown):value is JsonRecord{
  return typeof value==='object'&&value!==null&&!Array.isArray(value);
}
function hasStrings(value:unknown,fields:readonly string[]):boolean{
  return isRecord(value)&&fields.every(field=>typeof value[field]==='string');
}
function isMountainEnrichment(value:unknown):value is JsonRecord{
  if(!isRecord(value)||typeof value.description!=='string')return false;
  for(const field of ['routes','huts','highlights','sources','photos'])if(!Array.isArray(value[field]))return false;
  const routes=value.routes as unknown[],huts=value.huts as unknown[],highlights=value.highlights as unknown[];
  const sources=value.sources as unknown[],photos=value.photos as unknown[];
  if(routes.some((item:unknown)=>!hasStrings(item,['name','trailhead','feature','sourceUrl','sourceTitle'])))return false;
  if(huts.some((item:unknown)=>!hasStrings(item,['name','route','feature','sourceUrl','sourceTitle'])))return false;
  if(highlights.some((item:unknown)=>!hasStrings(item,['text','sourceUrl','sourceTitle'])))return false;
  if(sources.some((item:unknown)=>!hasStrings(item,['title','url'])))return false;
  if(photos.some((item:unknown)=>!hasStrings(item,['src','alt','caption','author','sourceUrl','license'])||
    (isRecord(item)&&['originalTitle','licenseUrl','modification'].some(field=>field in item&&typeof item[field]!=='string'))))return false;
  if(value.visitorStats!==null&&(!hasStrings(value.visitorStats,['period','metric','sourceUrl','sourceTitle'])||
    !isRecord(value.visitorStats)||typeof value.visitorStats.count!=='number'||!Number.isFinite(value.visitorStats.count)||value.visitorStats.count<0))return false;
  return true;
}

export function createMountainEnrichmentLoader(
  allowlist:readonly string[]=MOUNTAIN_ENRICHMENT_IDS,
  baseUrl:string='',
  fetcher?:Fetcher,
): (mountainId:string)=>Promise<JsonRecord>{
  const allowed=new Set(allowlist);
  const base=baseUrl.endsWith('/')?baseUrl:`${baseUrl}/`;
  const cache=new Map<string,Promise<JsonRecord>>();
  return (mountainId:string)=>{
    if(!allowed.has(mountainId))return Promise.reject(new Error('Mountain ID is not in the allowlist'));
    const cached=cache.get(mountainId);
    if(cached)return cached;
    const request=(fetcher??((url:string)=>globalThis.fetch(url) as unknown as Promise<FetchResponse>))(`${base}mountain-enrichment/${mountainId}.json`).then(async response=>{
      if(!response.ok)throw new Error(`Mountain enrichment request failed: HTTP ${response.status}`);
      const data=await response.json();
      if(!isMountainEnrichment(data))throw new Error('Invalid mountain enrichment response');
      return data;
    }).catch(error=>{
      cache.delete(mountainId);
      throw error;
    });
    cache.set(mountainId,request);
    return request;
  };
}
