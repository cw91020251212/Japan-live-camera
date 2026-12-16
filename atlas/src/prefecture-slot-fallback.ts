import mascotSourceImages from '../data/mascot-source-images.json';
import { appendGuideArticlePhoto, bindSightArticlePhotos } from './article-photos';
import { appendEditorialQuotation } from './editorial-quotations';
import { getExtraPhotos, type ExtraPhoto } from './extra-photos';
import type { PersonPortraits } from './guide-inline-photos';
import { bindHistoryArticles, type HistoryArticle } from './history-articles';
import { getLocalGuide } from './local-guide-data';
import { appendMascotStaticEmbed } from './mascot-static-embeds';
import { getPlaceLocation } from './place-locations';
import { getPrefectureSights } from './prefecture-sights';
import { getTermPronunciations } from './pronunciation-terms';
import { createSightPhoto, type SightPhotoBinding } from './sight-photos';

const portraitDatasets = import.meta.glob<unknown>('../data/person-portraits.json', { eager: true, import: 'default' });
const portraits = portraitDatasets['../data/person-portraits.json'] as PersonPortraits | undefined;

export function getPersonPortraits(): PersonPortraits | undefined {
  return portraits;
}

export function getMascotSourceImage(code: string): string | undefined {
  return (mascotSourceImages as Record<string, string>)[code];
}

export function createSightPhotoWithBindings(
  code: string,
  sight: { name: string; url: string },
  photos: readonly ExtraPhoto[],
  hero: { url: string; figure: HTMLElement } | undefined,
  input: readonly SightPhotoBinding[],
  page?: HTMLElement,
): HTMLElement | undefined {
  return createSightPhoto(code, sight, photos, hero, input, page);
}

export function bindHistoryArticlesWithRecords(page: HTMLElement, code: string, records: readonly HistoryArticle[]): void {
  bindHistoryArticles(page, code, records);
}

export {
  appendEditorialQuotation,
  appendGuideArticlePhoto,
  appendMascotStaticEmbed,
  bindHistoryArticles,
  bindSightArticlePhotos,
  createSightPhoto,
  getExtraPhotos,
  getLocalGuide,
  getPlaceLocation,
  getPrefectureSights,
  getTermPronunciations,
};
