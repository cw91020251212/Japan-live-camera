import prefectureSource from './onsen-source.json';
import type {OnsenArea} from './onsen-data';

let areaMap: Map<string, OnsenArea> | null = null;
function getAreaMap(): Map<string, OnsenArea> {
  if (!areaMap) {
    areaMap = new Map<string, OnsenArea>();
    for (const prefecture of prefectureSource) {
      for (const area of prefecture.onsen_areas) {
        areaMap.set(`${prefecture.prefecture_code}\0${area.name_ja}`, {
          ...area,
          prefecture_code: prefecture.prefecture_code,
          prefecture_zh_hant: prefecture.prefecture_zh_hant,
          region_zh_hant: prefecture.region_zh_hant,
          coverage_note_zh_hant: prefecture.coverage_note_zh_hant,
        });
      }
    }
  }
  return areaMap;
}

export function findOnsenDetails(prefectureCode: string, nameJa: string): OnsenArea | undefined {
  return getAreaMap().get(`${prefectureCode}\0${nameJa}`);
}
