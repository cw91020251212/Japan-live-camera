import directorySource from './onsen-directory.json';

export type OnsenDirectoryArea = {
  prefecture_code: string;
  prefecture_zh_hant: string;
  region_zh_hant: string;
  name_ja: string;
  name_zh_hant: string;
  summary_zh_hant: string;
  town_or_area: string;
};

type DirectoryPrefecture = {
  prefecture_code: string;
  prefecture_zh_hant: string;
  region_zh_hant: string;
  onsen_areas: Array<Pick<OnsenDirectoryArea, 'name_ja'|'name_zh_hant'|'summary_zh_hant'|'town_or_area'>>;
};

export const ONSEN_DIRECTORY: OnsenDirectoryArea[] = (directorySource as DirectoryPrefecture[]).flatMap(prefecture =>
  prefecture.onsen_areas.map(area => ({...area, prefecture_code: prefecture.prefecture_code,
    prefecture_zh_hant: prefecture.prefecture_zh_hant, region_zh_hant: prefecture.region_zh_hant})),
);

const searchTextCache = new WeakMap<OnsenDirectoryArea, string>();
function searchableText(area: OnsenDirectoryArea): string {
  let text = searchTextCache.get(area);
  if (text === undefined) {
    text = [area.name_ja, area.name_zh_hant, area.prefecture_zh_hant, area.town_or_area, area.summary_zh_hant]
      .join(' ').normalize('NFKC').toLocaleLowerCase();
    searchTextCache.set(area, text);
  }
  return text;
}

export function filterOnsenDirectory(prefectureCode = '', query = ''): OnsenDirectoryArea[] {
  const needle = query.trim().normalize('NFKC').toLocaleLowerCase();
  return ONSEN_DIRECTORY.filter(area => {
    if (prefectureCode && area.prefecture_code !== prefectureCode) return false;
    if (!needle) return true;
    return searchableText(area).includes(needle);
  });
}
