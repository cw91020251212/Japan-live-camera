import photoSource from './onsen-photos.json';
import type {OnsenArea} from './onsen-data';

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

export const ONSEN_PHOTOS = photoSource as OnsenPhoto[];
export function onsenPhotosForArea(area: Pick<OnsenArea, 'prefecture_code'|'name_ja'>): OnsenPhoto[] {
  return ONSEN_PHOTOS.filter(item => item.prefecture_code === area.prefecture_code && item.name_ja === area.name_ja && !item.historical);
}
export function onsenVisualForArea(area: Pick<OnsenArea, 'prefecture_code'|'name_ja'>) {
  const photo = onsenPhotosForArea(area)[0];
  if (photo) return {kind: 'photo' as const, photo};
  return {kind: 'pending-photo' as const, prefecture_code: area.prefecture_code, name_ja: area.name_ja};
}
