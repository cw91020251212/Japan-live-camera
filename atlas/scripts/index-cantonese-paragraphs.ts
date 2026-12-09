// Run from atlas/: npx tsx scripts/index-cantonese-paragraphs.ts /tmp/paragraphs.json
import {readFileSync,writeFileSync} from 'node:fs';
import {categoryName} from '../src/local-guide-categories';
import {PREFECTURE_PROFILES} from '../src/prefecture-profiles.generated';
import type {GuideCard} from '../src/local-guide-data';
import type {PrefectureSight} from '../src/prefecture-sights';
import {cantoneseTextId} from '../src/cantonese-text-id';

const guides: Record<string, GuideCard> = JSON.parse(readFileSync('data/local-guides.json','utf8'));
const sights: Record<string, PrefectureSight[]> = JSON.parse(readFileSync('data/prefecture-sights.json','utf8'));
const paragraphs = new Map<string, {code:string; id:string; text:string}>();
const lookup: Record<string,string> = {};
for (const [code, guide] of Object.entries(guides).sort(([a], [b]) => a.localeCompare(b))) {
  const texts = [PREFECTURE_PROFILES[code].intro, ...sights[code].slice(0,2).map(s=>s.description),
    ...(guide.areas ?? []).map(a=>a.text), ...guide.items.flatMap(i=>[i.text, i.detail?.trim() ? `${categoryName(i.category)} · ${i.detail.trim()}` : '']), guide.access.text];
  for (const raw of texts) {
    const text=raw.trim().normalize('NFC'); if (!text) continue;
    const id=cantoneseTextId(text);const prior=paragraphs.get(id);
    if (prior && prior.text !== text) throw new Error('Cantonese paragraph hash collision: '+id);
    if (prior) continue;
    paragraphs.set(id,{code,id,text});lookup[id]=code;
  }
}
const serialized=JSON.stringify(lookup,null,2)+'\n';
if(process.argv.includes('--check')) {
  if(readFileSync('data/cantonese-paragraphs.json','utf8')!==serialized) throw new Error('Cantonese audio index is stale');
} else {
  writeFileSync('data/cantonese-paragraphs.json',serialized);
  if(process.argv[2]) writeFileSync(process.argv[2],JSON.stringify([...paragraphs.values()],null,2)+'\n');
}
console.log(`${paragraphs.size} unique Cantonese audio texts`);
