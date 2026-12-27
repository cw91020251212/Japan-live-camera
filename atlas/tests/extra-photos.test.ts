// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { ExtraPhoto } from '../src/extra-photos';
import { PREFECTURE_PROFILES } from '../src/prefecture-profiles.generated';
import { PREFECTURES } from '../src/regions';
import articlePhotos from '../data/article-photos.json';
import { travelAnchor } from '../src/travel-anchor';

const sources = vi.hoisted(() => ({ profile: vi.fn(), photos: vi.fn() }));
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: sources.profile }));
vi.mock('../src/extra-photos', async importOriginal => ({
  ...await importOriginal<typeof import('../src/extra-photos')>(), getExtraPhotos: sources.photos,
}));
import { normalizeExtraPhotos } from '../src/extra-photos';
import { mountPrefecture } from '../src/prefecture-page';

const pref = PREFECTURES.find(p => p.code === '13')!;
const photo: ExtraPhoto = {
  code: '13', url: '/photos/extra-13-scenery.webp', caption: '東京都・川沿いの街並み',
  alt: '隅田川沿岸的街景', author: '攝影作者甲', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Scenery.jpg',
  license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: 1200, height: 800,
};
const second: ExtraPhoto = { ...photo, url: '/photos/extra-13-coast.webp', caption: '東京都・海濱',
  alt: '東京都的海濱', author: '攝影作者乙', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Coast.jpg',
  license: '公有領域', licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/', width: 800, height: 1200 };
const original = { url: '/photos/original.webp', alt: '原有主圖', credit: '原有作者', creditUrl: 'https://commons.wikimedia.org/wiki/File:Original.jpg' };
let root: HTMLElement;
const extraScope = ':is(.pf-hero, .pf-extra-gallery)';
const mount = () => {
  mountPrefecture(root, { cameras: [], doors: [] }, pref);
  // Guide photos require their exact story; custom profiles still retain the
  // original supplied sight photos without acquiring the built-in mascot story.
  const expected = articlePhotos.filter(article => article.code === pref.code && (
    article.kind === 'sight' || root.querySelector(`#${travelAnchor('guide', article.title)}`)
  ));
  expect(Array.from(root.querySelectorAll('.pf-article-photo img'), image => image.getAttribute('src')).sort())
    .toEqual(expected.map(article => import.meta.env.BASE_URL + article.photo.url.slice(1)).sort());
  expect(root.querySelectorAll('.pf-article-photo')).toHaveLength(expected.length);
  for (const article of expected) {
    const image = root.querySelector<HTMLImageElement>(`img[src="${import.meta.env.BASE_URL + article.photo.url.slice(1)}"]`)!;
    const target = image.closest(article.kind === 'sight' ? '.pf-sight' : 'article.lg-item');
    expect(target?.id).toBe(travelAnchor(article.kind === 'sight' ? 'sight' : 'guide', article.title));
    expect(target?.getAttribute('aria-label')).toBe(article.title);
  }
  expect(root.querySelector('.pf-hero .pf-article-photo, .pf-extra-gallery .pf-article-photo')).toBeNull();
};

beforeEach(() => {
  root = document.createElement('main');
  document.body.append(root);
  window.history.replaceState({}, '', '/places/13?area=kanto&find=%20東京%20');
  sources.profile.mockReset().mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: original });
  sources.photos.mockReset().mockReturnValue(normalizeExtraPhotos([photo, second]));
});
afterEach(() => { root.remove(); vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe('additional prefecture scenery', () => {
  it('scopes image URLs once to a Pages subdirectory without changing canonical photo data', () => {
    vi.stubEnv('BASE_URL', '/machiatlas/');
    mount();
    expect(root.querySelector('.pf-extra-image')?.getAttribute('src')).toBe('/machiatlas/photos/extra-13-scenery.webp');
    expect(photo.url).toBe('/photos/extra-13-scenery.webp');
    expect(normalizeExtraPhotos([photo])[0].url).toBe(photo.url);
    expect(root.querySelector('.pf-extra-gallery .pf-extra-source')?.getAttribute('href')).toBe(photo.sourceUrl);
  });

  it('renders a single caption and collapsed photographer, source and license beneath each image', () => {
    mount();
    expect(root.querySelector('.pf-extra-gallery')?.previousElementSibling).toBe(root.querySelector('.pf-sights'));
    expect(root.querySelectorAll('.pf-extra-gallery .pf-extra-photo')).toHaveLength(2);
    expect(root.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(original.url);
    const figures = Array.from(root.querySelectorAll<HTMLElement>('.pf-extra-gallery .pf-extra-photo'));
    for (const [index, record] of [photo, second].entries()) {
      const figure = figures[index];
      const image = figure.querySelector('img')!;
      expect(image.getAttribute('src')).toBe(record.url);
      expect(image.alt).toBe(record.alt);
      expect(image.loading).toBe('lazy');
      expect(image.decoding).toBe('async');
      expect(image.width).toBe(record.width);
      expect(image.height).toBe(record.height);
      expect(image.nextElementSibling?.tagName).toBe('FIGCAPTION');
      expect(figure.querySelector('.pf-extra-place')?.textContent).toBe(record.caption);
      const credits = figure.querySelector<HTMLDetailsElement>('.pf-extra-credits')!;
      expect(credits.open).toBe(false);
      expect(credits.querySelector('summary')?.textContent).toBe('攝影出處');
      expect(figure.querySelector('figcaption')?.children).toHaveLength(2);
      expect(figure.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${record.author}`);
      const source = figure.querySelector<HTMLAnchorElement>('.pf-extra-source')!;
      const license = figure.querySelector<HTMLAnchorElement>('.pf-extra-license')!;
      expect(source.href).toBe(record.sourceUrl);
      expect(license.href).toBe(record.licenseUrl);
      expect(license.textContent).toBe(record.license);
      for (const link of [source, license]) {
        expect(link.target).toBe('_blank');
        expect(link.rel).toContain('noopener');
        expect(link.closest('details')).toBe(credits);
        expect(link.closest('[hidden], button')).toBeNull();
      }
      credits.open = true;
      expect(credits.textContent).toContain(record.author);
      expect(credits.textContent).toContain(record.license);
    }
    expect(root.querySelector('.pf-extra-gallery button')).toBeNull();
  });

  it('promotes the first additional image when no original hero exists and never doubles it in the gallery', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    mount();
    expect(root.querySelector('.pf-hero .pf-extra-lead img')?.getAttribute('src')).toBe(photo.url);
    expect(root.querySelector('.pf-extra-gallery img')?.getAttribute('src')).toBe(second.url);
    expect(root.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
    expect(root.querySelector('.pf-photo-image')).toBeNull();
    expect(root.querySelector('.pf-hero.pf-hero-text')).toBeNull();
  });

  it('shows one lead without an empty gallery when only one image is available', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    sources.photos.mockReturnValue([photo]);
    mount();
    expect(root.querySelectorAll(':is(.pf-hero, .pf-extra-gallery) .pf-extra-photo')).toHaveLength(1);
    expect(root.querySelector('.pf-extra-gallery, #pf-extra-title')).toBeNull();
  });

  it('keeps the no-photo text layout when the county has no additional photography', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    sources.photos.mockReturnValue([]);
    mount();
    expect(root.querySelector('.pf-hero.pf-hero-text')).not.toBeNull();
    expect(root.querySelector('.pf-extra-gallery, .pf-hero .pf-extra-photo')).toBeNull();
  });

  it('does not duplicate a new photograph already used as the supplied hero', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: { ...original, url: photo.url } });
    sources.photos.mockReturnValue([photo]);
    mount();
    expect(root.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
    expect(root.querySelector('.pf-extra-gallery')).toBeNull();
  });

  it('does not attach built-in gallery imagery to unrelated custom/mock profiles', () => {
    sources.profile.mockReturnValue({ intro: '自訂旅遊資料', sourceUrl: 'https://example.jp/', sourceName: '自訂來源' });
    mount();
    expect(sources.photos).not.toHaveBeenCalled();
    expect(root.querySelector('.pf-extra-gallery')).toBeNull();
    expect(root.querySelector(`${extraScope} :is(figure, img)`)).toBeNull();
    expect(root.querySelectorAll('img:not(.lg-inline-image):not(.pf-sight-video-thumbnail)')).toHaveLength(0);
  });

  it('retains exactly one camera action scoped to the current prefecture and directory context', () => {
    mount();
    const links = root.querySelectorAll<HTMLAnchorElement>('a[href^="/map/"]');
    expect(links).toHaveLength(1);
    expect(links[0].textContent).toBe('LIVE CAM · 鏡頭 0');
    expect(links[0].getAttribute('href')).toBe('/map/kanto?pref=13&area=kanto&find=%E6%9D%B1%E4%BA%AC');
    expect(root.querySelector('.pf-extra-gallery')?.textContent).not.toContain('LIVE CAM');
    mount();
    expect(root.querySelectorAll('.pf-extra-gallery .pf-extra-photo')).toHaveLength(2);
    expect(root.querySelectorAll('.pf-page')).toHaveLength(1);
  });

  it('removes failed new images and the last empty gallery while preserving page navigation', () => {
    sources.photos.mockReturnValue([photo]);
    mount();
    root.querySelector('.pf-extra-image')!.dispatchEvent(new Event('error'));
    expect(root.querySelector('.pf-extra-gallery')).toBeNull();
    expect(root.querySelector('.pf-photo-image')).not.toBeNull();
    expect(root.querySelector('.pf-map-link')).not.toBeNull();
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    mount();
    root.querySelector('.pf-extra-image')!.dispatchEvent(new Event('error'));
    expect(root.querySelector('.pf-extra-lead')).toBeNull();
    expect(root.querySelector('.pf-hero.pf-hero-text')).not.toBeNull();
  });

  it('uses uncropped responsive images, below-photo credits and a single phone column', () => {
    const css = readFileSync(`${process.cwd()}/src/prefecture-page.css`, 'utf8');
    expect(css).toMatch(/\.pf-page \.pf-extra-image \{[^}]*width: 100%;[^}]*height: auto;[^}]*max-height: none;[^}]*aspect-ratio: auto;[^}]*object-fit: contain/);
    expect(css).toMatch(/@media \(max-width: 760px\) \{\s*\.pf-page \.pf-extra-grid \{ grid-template-columns: minmax\(0, 1fr\)/);
    expect(css).not.toMatch(/\.pf-extra-(?:photo|caption|image|provenance)[^{}]*\{[^}]*(?:position: absolute|object-fit: cover)/);
  });
});

describe('additional-photo data boundary', () => {
  it('groups by prefecture and deduplicates each local asset without losing another county', () => {
    const rows = normalizeExtraPhotos([photo, photo, second, { ...photo, code: '01' }]);
    expect(rows).toHaveLength(3);
    expect(rows.filter(row => row.code === '13').map(row => row.url)).toEqual([photo.url, second.url]);
    expect(normalizeExtraPhotos(undefined)).toEqual([]);
  });

  it.each([
    { code: '48' }, { url: '//evil.example/photo.webp' }, { url: '/photos/extra-../evil.webp' },
    { url: '/photos/extra-13.jpg' }, { caption: ' ' }, { alt: '' }, { author: '' },
    { sourceUrl: 'javascript:alert(1)' }, { sourceUrl: 'https://user:password@example.jp/' },
    { licenseUrl: 'https://example.jp/\nunsafe' }, { license: 'CC BY 4.0' }, { width: 0 }, { height: 2.5 },
  ])('rejects unsafe or incomplete additional-photo records: %j', override => {
    expect(normalizeExtraPhotos([{ ...photo, ...override }])).toEqual([]);
  });

  it('inserts supplied captions and authors as inert text, never markup', () => {
    const hostile = '<img src=x onerror=alert(1)>';
    sources.photos.mockReturnValue([{ ...photo, caption: hostile, author: hostile }]);
    mount();
    expect(root.querySelector('.pf-extra-gallery .pf-extra-place')?.textContent).toBe(hostile);
    expect(root.querySelector('.pf-extra-gallery .pf-extra-author')?.textContent).toBe(`攝影：${hostile}`);
    expect(root.querySelectorAll('.pf-extra-gallery .pf-extra-photo img')).toHaveLength(1);
    expect(root.querySelector('script, img[onerror]')).toBeNull();
  });
});
