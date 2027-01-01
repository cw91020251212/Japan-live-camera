import prefectureSource from './onsen-source.json';
import bathSource from './onsen-baths.json';
import locationSource from './onsen-locations.json';
import photoSource from './onsen-photos.json';

export type OnsenAreaSource = (typeof prefectureSource)[number]['onsen_areas'][number];
export type OnsenArea = OnsenAreaSource & {
  prefecture_code: string;
  prefecture_zh_hant: string;
  region_zh_hant: string;
  coverage_note_zh_hant: string;
  history_source_url?: string;
  history_zh_hant?: string;
  travel_recommendation_zh_hant?: string;
};
export type OnsenLocation = {
  prefecture_code: string;
  name_ja: string;
  lat: number;
  lon: number;
  source_kind: 'wikipedia-article' | 'wikidata-entity' | 'openstreetmap-feature';
  source_url: string;
};
export type OnsenPhoto = {
  prefecture_code: string;
  name_ja: string;
  src: string;
  alt: string;
  caption: string;
  author: string;
  source_url: string;
  license: string;
  license_url: string;
  modification_note?: string;
  historical?: boolean;
};
export type ConfirmedFreeBath = (typeof bathSource)[number];

export const ONSEN_AREAS: OnsenArea[] = prefectureSource.flatMap(prefecture =>
  prefecture.onsen_areas.map(area => ({
    ...area,
    prefecture_code: prefecture.prefecture_code,
    prefecture_zh_hant: prefecture.prefecture_zh_hant,
    region_zh_hant: prefecture.region_zh_hant,
    coverage_note_zh_hant: prefecture.coverage_note_zh_hant,
  })),
);

export const ONSEN_LOCATIONS = locationSource as OnsenLocation[];
export const ONSEN_PHOTOS = photoSource as OnsenPhoto[];
export const CONFIRMED_FREE_BATHS: ConfirmedFreeBath[] = bathSource;

export function findOnsenArea(prefectureCode: string, nameJa: string): OnsenArea | undefined {
  return ONSEN_AREAS.find(area => area.prefecture_code === prefectureCode && area.name_ja === nameJa);
}

export function filterOnsenAreas(prefectureCode = '', query = ''): OnsenArea[] {
  const needle = query.trim().normalize('NFKC').toLocaleLowerCase();
  return ONSEN_AREAS.filter(area => {
    if (prefectureCode && area.prefecture_code !== prefectureCode) return false;
    if (!needle) return true;
    const searchable = [area.name_ja, area.name_zh_hant, area.prefecture_zh_hant, area.town_or_area, area.summary_zh_hant]
      .join(' ').normalize('NFKC').toLocaleLowerCase();
    return searchable.includes(needle);
  });
}

export function youtubeVideoId(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be', 'www.youtu.be'].includes(host)) return null;
    const path = url.pathname.split('/').filter(Boolean);
    const id = host.endsWith('youtu.be') ? path[0]
      : url.pathname === '/watch' ? url.searchParams.get('v')
      : ['embed', 'shorts', 'live', 'v'].includes(path[0]) ? path[1] : null;
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function onsenPhotosForArea(area: Pick<OnsenArea, 'prefecture_code'|'name_ja'>): OnsenPhoto[] {
  return ONSEN_PHOTOS.filter(item => item.prefecture_code === area.prefecture_code && item.name_ja === area.name_ja && !item.historical);
}
export function onsenVisualForArea(area: OnsenArea) {
  const photo = onsenPhotosForArea(area)[0];
  if (photo) return {kind: 'photo' as const, photo};
  return {kind: 'pending-photo' as const, prefecture_code: area.prefecture_code, name_ja: area.name_ja};
}
