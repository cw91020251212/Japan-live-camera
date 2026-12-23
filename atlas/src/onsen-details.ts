import prefectureSource from './onsen-source.json';
import type {OnsenArea} from './onsen-data';

const areas: OnsenArea[] = prefectureSource.flatMap(prefecture =>
  prefecture.onsen_areas.map(area => ({...area,
    prefecture_code: prefecture.prefecture_code,
    prefecture_zh_hant: prefecture.prefecture_zh_hant,
    region_zh_hant: prefecture.region_zh_hant,
    coverage_note_zh_hant: prefecture.coverage_note_zh_hant,
  })),
);

export function findOnsenDetails(prefectureCode: string, nameJa: string): OnsenArea | undefined {
  return areas.find(area => area.prefecture_code === prefectureCode && area.name_ja === nameJa);
}
