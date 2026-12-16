import type { ArticlePhoto } from './article-photo-render';
import { createArticlePhoto } from './article-photo-render';
import type { EditorialQuotation } from './editorial-quotation-render';
import { renderEditorialQuotation } from './editorial-quotation-render';
import type { ExtraPhoto } from './extra-photo-render';
import type { PersonPortrait, PersonPortraits } from './guide-inline-photos';
import { renderHistoryArticles, type HistoryArticle } from './history-article-render';
import type { LocalGuide } from './local-guide-data';
import type { MascotStaticEmbed } from './mascot-static-embed-render';
import { renderMascotStaticEmbed } from './mascot-static-embed-render';
import { getPlaceLocationFromData, type PlaceLocation, type PlaceLocationData } from './place-locations-ui';
import type { PrefectureSight } from './prefecture-sights';
import type { TermPronunciation } from './pronunciation-terms';
import { renderSightPhoto, type SightPhotoBinding } from './sight-photo-render';
import { travelAnchor } from './travel-anchor';
import * as fallback from './prefecture-slot-fallback';

export type PrefectureBundle = {
  code: string;
  localGuide?: LocalGuide;
  extraPhotos: ExtraPhoto[];
  sights: readonly PrefectureSight[];
  sightPhotos: SightPhotoBinding[];
  articlePhotos: ArticlePhoto[];
  historyArticles: HistoryArticle[];
  personPortraits?: Record<string, PersonPortrait>;
  termPronunciations: Record<string, readonly TermPronunciation[]>;
  placeLocations: PlaceLocationData;
  mascotStaticEmbeds: MascotStaticEmbed[];
  mascotSourceImage?: string;
  editorialQuotations: EditorialQuotation[];
};

let activeBundle: PrefectureBundle | null = null;

export function setActivePrefectureBundle(bundle: PrefectureBundle | null): void {
  activeBundle = bundle;
}

export function getActivePrefectureBundle(code: string): PrefectureBundle | null {
  return activeBundle && activeBundle.code === code ? activeBundle : null;
}

export function resolveLocalGuide(code: string): LocalGuide | undefined {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? bundle.localGuide : fallback.getLocalGuide(code);
}

export function resolveExtraPhotos(code: string): ExtraPhoto[] {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? bundle.extraPhotos.map(photo => ({ ...photo })) : fallback.getExtraPhotos(code);
}

export function resolvePrefectureSights(code: string): readonly PrefectureSight[] {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? bundle.sights : fallback.getPrefectureSights(code);
}

export function resolveTermPronunciations(code: string, title: string): readonly TermPronunciation[] {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? (bundle.termPronunciations[title] ?? []) : fallback.getTermPronunciations(code, title);
}

export function resolvePlaceLocation(code: string, id: string, expectedName?: string): PlaceLocation | null {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? getPlaceLocationFromData(id, expectedName, bundle.placeLocations) : fallback.getPlaceLocation(id, expectedName);
}

export function resolvePersonPortraits(code: string): PersonPortraits | undefined {
  const bundle = getActivePrefectureBundle(code);
  if (bundle) return bundle.personPortraits ? { [code]: bundle.personPortraits } : {};
  return fallback.getPersonPortraits();
}

export function resolveMascotSourceImage(code: string): string | undefined {
  const bundle = getActivePrefectureBundle(code);
  return bundle ? bundle.mascotSourceImage : fallback.getMascotSourceImage(code);
}

export function applyGuideArticlePhoto(entry: HTMLElement, code: string, title: string, itemCategory: string): void {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) {
    fallback.appendGuideArticlePhoto(entry, code, title, itemCategory);
    return;
  }
  const matches = bundle.localGuide?.items.filter(item => item.title === title) ?? [];
  if (matches.length !== 1 || matches[0].category !== itemCategory || entry.getAttribute('aria-label') !== title) return;
  const item = bundle.articlePhotos.find(photo => photo.code === code && photo.kind === 'guide' && photo.title === title);
  if (!item || entry.querySelector('.pf-article-photo')) return;
  entry.querySelector('.lg-item-text')?.after(createArticlePhoto(item));
}

export function applySightArticlePhotos(page: HTMLElement, code: string): void {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) {
    fallback.bindSightArticlePhotos(page, code);
    return;
  }
  for (const item of bundle.articlePhotos) {
    if (item.code !== code || item.kind !== 'sight') continue;
    const entries = Array.from(page.querySelectorAll<HTMLElement>('.pf-sight')).filter(entry =>
      entry.getAttribute('aria-label') === item.title && entry.id === travelAnchor('sight', item.title));
    if (entries.length !== 1 || entries[0].querySelector('.pf-sight-photo, .pf-article-photo')) continue;
    const src = import.meta.env.BASE_URL + item.photo.url.slice(1);
    if (Array.from(page.querySelectorAll('img')).some(image => image.getAttribute('src') === src)) continue;
    const textNode = entries[0].querySelector('.pf-sight-description');
    if (!textNode) continue;
    const figure = createArticlePhoto(item);
    figure.classList.add('pf-sight-photo');
    textNode.after(figure);
  }
}

export function applyMascotStaticEmbed(entry: HTMLElement, code: string, title: string, category: string, onFailure?: () => void): boolean {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) return fallback.appendMascotStaticEmbed(entry, code, title, category, onFailure);
  if (category !== 'mascot' || entry.tagName !== 'ARTICLE' || entry.id !== travelAnchor('guide', title)
    || entry.getAttribute('aria-label') !== title || !entry.querySelector('.lg-item-text')
    || entry.querySelector('.pf-article-photo, .lg-mascot-static-embed')) return false;
  const item = bundle.mascotStaticEmbeds.find(value => value.code === code && value.title === title);
  return item ? renderMascotStaticEmbed(entry, item, onFailure) : false;
}

export function applyEditorialQuotation(entry: HTMLElement, code: string, title: string, category: string, onFailure?: () => void): boolean {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) return fallback.appendEditorialQuotation(entry, code, title, category, onFailure);
  if (category !== 'mascot' || entry.tagName !== 'ARTICLE' || entry.id !== travelAnchor('guide', title)
    || entry.getAttribute('aria-label') !== title || !entry.querySelector('.lg-item-text')
    || entry.querySelector('.lg-design-criticism')
    || entry.querySelector('.pf-article-photo img, .lg-mascot-static-embed img, .lg-design-quotation img')) return false;
  const q = bundle.editorialQuotations.find(value => value.code === code && value.title === title);
  return q ? renderEditorialQuotation(entry, q, onFailure) : false;
}

export function applySightPhoto(
  code: string,
  sight: { name: string; url: string },
  photos: readonly ExtraPhoto[],
  hero?: { url: string; figure: HTMLElement },
  page?: HTMLElement,
): HTMLElement | undefined {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) return fallback.createSightPhoto(code, sight, photos, hero, undefined, page);
  const isScenery = (photo: ExtraPhoto): boolean => {
    if (photo.role === 'portrait') return false;
    return !bundle.localGuide?.items.some(item => ['people', 'athlete'].includes(item.category) && item.title === photo.guideTitle);
  };
  return renderSightPhoto(code, sight, photos, isScenery, bundle.sightPhotos, hero, page);
}

export function applyHistoryArticles(page: HTMLElement, code: string): void {
  const bundle = getActivePrefectureBundle(code);
  if (!bundle) {
    fallback.bindHistoryArticles(page, code);
    return;
  }
  renderHistoryArticles(
    page,
    code,
    bundle.historyArticles,
    (id, title) => getPlaceLocationFromData(id, title, bundle.placeLocations),
    article => article,
  );
}
