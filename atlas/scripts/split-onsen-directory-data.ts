import {readFile, writeFile} from 'node:fs/promises';

type SourceArea = {name_ja: string; name_zh_hant: string; summary_zh_hant: string; town_or_area: string};
type SourcePrefecture = {
  prefecture_code: string;
  prefecture_zh_hant: string;
  region_zh_hant: string;
  onsen_areas: SourceArea[];
};

const source = JSON.parse(await readFile('src/onsen-source.json', 'utf8')) as SourcePrefecture[];
const summary = source.map(prefecture => ({
  prefecture_code: prefecture.prefecture_code,
  prefecture_zh_hant: prefecture.prefecture_zh_hant,
  region_zh_hant: prefecture.region_zh_hant,
  onsen_areas: prefecture.onsen_areas.map(({name_ja, name_zh_hant, summary_zh_hant, town_or_area}) =>
    ({name_ja, name_zh_hant, summary_zh_hant, town_or_area})),
}));
await writeFile('src/onsen-directory.json', `${JSON.stringify(summary)}\n`);
console.log(`Generated src/onsen-directory.json (${summary.reduce((count, item) => count + item.onsen_areas.length, 0)} areas)`);
