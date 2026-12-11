// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getArticlePhotos, normalizeArticlePhotos, type ArticlePhoto } from '../src/article-photos';
import { getLocalGuide } from '../src/local-guide-data';
import { getExtraPhotos } from '../src/extra-photos';
import { renderLocalGuide } from '../src/local-guide';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';

const contexts = (JSON.parse(readFileSync('data/article-photos.json', 'utf8')) as ArticlePhoto[]).filter(row => row.context);
afterEach(() => { document.body.replaceChildren(); window.history.replaceState({}, '', '/'); });

describe('independently verified physical places in people stories', () => {
  it('ships reviewed venues as context only, with exact article sources and accurate captions', () => {
    expect(contexts.length).toBeGreaterThanOrEqual(5);
    for (const row of contexts) {
      const guide = getLocalGuide(row.code)!.items.find(item => item.title === row.title)!;
      expect(['people', 'athlete']).toContain(guide.category);
      expect([guide.url, guide.extraSource?.url]).toContain(row.context!.sourceUrl);
      expect(row.photo.caption).toContain(row.context!.place);
      expect(row.photo.alt).toContain(row.context!.place);
      expect(normalizeArticlePhotos([row])).toHaveLength(1);
      expect(row.photo).not.toHaveProperty('role');
      expect(getExtraPhotos(row.code).some(photo => photo.url === row.photo.url)).toBe(false);
    }
  });
  it('requires exact binding and refuses unreviewed person, wrong county, wrong place and portrait-role records', () => {
    for (const change of [
      (row: any) => { delete row.context; },
      (row: any) => { row.context.sourceUrl = 'https://example.org/unrelated'; },
      (row: any) => { row.context.place = '另一間紀念館'; },
      (row: any) => { row.context.sourceUrl = 'http://example.org/source'; },
      (row: any) => { row.context.role = 'portrait'; },
      (row: any) => { row.photo.role = 'portrait'; },
      (row: any) => { row.photo.media = 'illustration'; },
      (row: any) => { row.code = '01'; },
    ]) {
      const row = structuredClone(contexts[0]); change(row);
      expect(normalizeArticlePhotos([row])).toEqual([]);
    }
    const ordinary = getArticlePhotos('21').find(row => row.title === '美濃和紙')!;
    expect(normalizeArticlePhotos([{ ...ordinary, context: contexts[0].context }])).toEqual([]);
  });
  it.each(contexts)('$code: $title binds the actual venue figure immediately to its own story, never to a portrait or gallery', row => {
    const guide = getLocalGuide(row.code)!;
    const page = renderLocalGuide(PREFECTURES.find(pref => pref.code === row.code)!, guide)!;
    const entry = page.querySelector(`#${travelAnchor('guide', row.title)}`)!;
    const figure = entry.querySelector<HTMLElement>('.pf-article-photo')!;
    expect(figure).not.toBeNull();
    expect(entry.querySelector('.lg-item-text')?.nextElementSibling).toBe(figure);
    expect(figure.dataset.articlePhoto).toBe(`${row.code}:guide:${row.title}`);
    expect(figure.querySelector('img')?.getAttribute('src')).toBe(row.photo.url);
    expect(page.querySelectorAll(`img[src="${row.photo.url}"]`)).toHaveLength(1);
    expect(figure.closest('.pf-extra-gallery, .pf-hero, .lg-portrait')).toBeNull();
    expect(figure.querySelector('.pf-extra-place')?.textContent).toBe(row.photo.caption);
    expect(figure.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(row.photo.sourceUrl);
    expect(figure.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(row.photo.licenseUrl);
    expect(getArticlePhotos(row.code).find(item => item.title === row.title)!.rights).not.toHaveProperty('evidence');
  });
  it('returns independent context metadata rather than allowing callers to alter a venue binding', () => {
    const row = contexts[0];
    const copy = getArticlePhotos(row.code).find(item => item.title === row.title)!;
    copy.context!.sourceUrl = 'https://example.org/changed';
    expect(getArticlePhotos(row.code).find(item => item.title === row.title)!.context).toEqual(row.context);
  });
});
