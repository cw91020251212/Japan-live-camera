import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {filterOnsenDirectory, ONSEN_DIRECTORY} from '../src/onsen-directory-data';

const source = JSON.parse(readFileSync('src/onsen-source.json', 'utf8')) as Array<{
  prefecture_code: string;
  prefecture_zh_hant: string;
  region_zh_hant: string;
  onsen_areas: Array<{name_ja:string;name_zh_hant:string;summary_zh_hant:string;town_or_area:string}>;
}>;
const generated = JSON.parse(readFileSync('src/onsen-directory.json', 'utf8'));

describe('generated onsen directory projection', () => {
  it('preserves all 79 source records in the existing prefecture and area order', () => {
    const expectedKeys = source.flatMap(prefecture => prefecture.onsen_areas.map(area => `${prefecture.prefecture_code}:${area.name_ja}`));
    expect(ONSEN_DIRECTORY).toHaveLength(79);
    expect(ONSEN_DIRECTORY.map(area => `${area.prefecture_code}:${area.name_ja}`)).toEqual(expectedKeys);
    expect(ONSEN_DIRECTORY[0].name_ja).toBe(source[0].onsen_areas[0].name_ja);
    expect(ONSEN_DIRECTORY.at(-1)?.name_ja).toBe(source.at(-1)?.onsen_areas.at(-1)?.name_ja);
  });

  it('is exactly reproducible from the authoritative source using only list and search fields', () => {
    const expected = source.map(prefecture => ({
      prefecture_code: prefecture.prefecture_code,
      prefecture_zh_hant: prefecture.prefecture_zh_hant,
      region_zh_hant: prefecture.region_zh_hant,
      onsen_areas: prefecture.onsen_areas.map(({name_ja,name_zh_hant,summary_zh_hant,town_or_area}) => ({name_ja,name_zh_hant,summary_zh_hant,town_or_area})),
    }));
    expect(generated).toEqual(expected);
    expect(Buffer.byteLength(JSON.stringify(generated))).toBeLessThan(Buffer.byteLength(JSON.stringify(source)));
  });

  it('keeps prefecture, multilingual name and summary search behavior with explicit empty results', () => {
    expect(filterOnsenDirectory('01', '')).toHaveLength(2);
    expect(filterOnsenDirectory('47', '')).toHaveLength(2);
    expect(filterOnsenDirectory('', '修善寺').some(area => area.name_ja === '修善寺温泉')).toBe(true);
    expect(filterOnsenDirectory('', 'no-such-onsen-query')).toEqual([]);
    expect(filterOnsenDirectory('99', '')).toEqual([]);
  });
});
