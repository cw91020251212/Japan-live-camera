import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {MOUNTAIN_ENRICHMENT_IDS} from '../src/mountain-enrichment-loader';

const MOUNTAIN_ID=/^m(?:00[1-9]|0[1-9][0-9]|100)$/;
const REQUIRED_FIELDS=['description','routes','huts','highlights','visitorStats','sources','photos'] as const;

export function splitMountainEnrichment(source:unknown,outputDir:string):{mountains:number;files:string[]}{
  if(typeof source!=='object'||source===null||Array.isArray(source))throw new Error('Invalid mountain enrichment source');
  const entries=Object.entries(source as Record<string,unknown>);
  for(const [id,record] of entries){
    if(!MOUNTAIN_ID.test(id))throw new Error(`Invalid mountain ID: ${id}`);
    if(typeof record!=='object'||record===null||Array.isArray(record))throw new Error(`Invalid mountain enrichment record: ${id}`);
    const item=record as Record<string,unknown>;
    if(REQUIRED_FIELDS.some(field=>!(field in item)))throw new Error(`Missing mountain enrichment fields: ${id}`);
  }
  mkdirSync(outputDir,{recursive:true});
  const files=entries.map(([id,record])=>{
    const filename=`${id}.json`;
    writeFileSync(join(outputDir,filename),`${JSON.stringify(record,null,2)}\n`);
    return filename;
  }).sort();
  return {mountains:entries.length,files};
}

if(process.argv[1]?.endsWith('/split-mountain-enrichment.ts')){
  const source=JSON.parse(await (await import('node:fs/promises')).readFile('src/mountain-enrichment.json','utf8')) as unknown;
  if(typeof source!=='object'||source===null||Array.isArray(source))throw new Error('Invalid mountain enrichment source');
  const ids=Object.keys(source as Record<string,unknown>).sort();
  const expected=[...MOUNTAIN_ENRICHMENT_IDS].sort();
  if(ids.length!==expected.length||ids.some((id,index)=>id!==expected[index]))throw new Error('Mountain enrichment source must contain exactly m001–m100');
  const result=splitMountainEnrichment(source,'public/mountain-enrichment');
  console.log(`Generated ${result.mountains} mountain enrichment slices in public/mountain-enrichment/`);
}
