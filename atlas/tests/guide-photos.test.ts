// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalGuide } from '../src/local-guide-data';
import type { ExtraPhoto } from '../src/extra-photos';
import { PREFECTURES } from '../src/regions';
import { PREFECTURE_PROFILES } from '../src/prefecture-profiles.generated';

const sources = vi.hoisted(() => ({ guide: vi.fn(), profile: vi.fn(), photos: vi.fn() }));
vi.mock('../src/local-guide-data', () => ({ getLocalGuide: sources.guide }));
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: sources.profile }));
vi.mock('../src/extra-photos', async importOriginal => ({
  ...await importOriginal<typeof import('../src/extra-photos')>(), getExtraPhotos: sources.photos,
}));
vi.mock('../src/prefecture-sights', () => ({ getPrefectureSights: () => [] }));
vi.mock('../src/prefecture-tourism', () => ({ getLocalTourism: () => undefined }));
vi.mock('../src/prefecture-resources', () => ({ getPrefectureResource: () => undefined }));
import { normalizeExtraPhotos } from '../src/extra-photos';
import { mountPrefecture } from '../src/prefecture-page';
import { renderLocalGuide } from '../src/local-guide';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, findTravelTarget } from '../src/travel-target';

const pref = PREFECTURES.find(pref => pref.code === '13')!;
const sample = (): LocalGuide => ({
  code: '13', reading: '', capital: '',
  access: { text: '', sourceLabel: '', url: '' },
  population: { persons: 0, asOf: '', sourceLabel: '', url: '' },
  items: Array.from({ length: 5 }, (_, index) => ({
    category: index === 4 ? 'craft' : 'walk', title: `文章 ${index + 1}`, text: `介紹 ${index + 1}`,
    sourceLabel: `官方 ${index + 1}`, url: `https://example.jp/guide-${index + 1}`,
  })),
});
const shot = (index: number, guideTitle?: string): ExtraPhoto => ({
  code: '13', url: `/photos/extra-synthetic-${index}.webp`, caption: `原有圖說 ${index}`, alt: `替代文字 ${index}`,
  author: `作者 ${index}`, sourceUrl: `https://example.jp/photo-${index}`,
  license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: 600, height: 900,
  ...(guideTitle ? { guideTitle } : {}),
});
const original = { url: '/photos/original.webp', alt: '原有主圖', credit: '原有作者', creditUrl: 'https://example.jp/original' };
let root: HTMLElement;
function mount(): HTMLElement {
  mountPrefecture(root, { cameras: [], doors: [] }, pref);
  return root.querySelector<HTMLElement>('.pf-page')!;
}
function article(page: HTMLElement, title: string): HTMLElement | null {
  return findTravelTarget(page, `#${travelAnchor('guide', title)}`);
}
function assertUniqueIds(page: HTMLElement): void {
  const ids = Array.from(page.querySelectorAll('[id]'), node => node.id);
  expect(new Set(ids).size).toBe(ids.length);
}
function assertVisibleImages(page: HTMLElement): void {
  for (const image of Array.from(page.querySelectorAll('img'))) expect(image.closest('details')).toBeNull();
  expect(page.querySelectorAll('.lg-item img')).toHaveLength(0);
}
function reciprocal(page: HTMLElement, photo: ExtraPhoto, captionId = travelAnchor('photo', photo.caption)) {
  const entry = article(page, photo.guideTitle!.trim())!;
  const caption = findTravelTarget(page, `#${captionId}`)!;
  const jump = entry.querySelector<HTMLAnchorElement>(`a[href="#${caption.id}"]`)!;
  const back = caption.querySelector<HTMLAnchorElement>(`a[href="#${entry.id}"]`)!;
  expect(jump.textContent).toBe(`看實景相片（${photo.caption}）`);
  expect(back.textContent).toBe(`返回文章：${photo.guideTitle!.trim()}`);
  for (const link of [jump, back]) {
    expect(link.tagName).toBe('A');
    expect(link.hasAttribute('target')).toBe(false);
    expect(link.hasAttribute('onclick')).toBe(false);
    expect(link.tabIndex).toBe(0);
  }
  expect(caption.tabIndex).toBe(-1);
  return { entry, caption, jump, back };
}
beforeEach(() => {
  window.history.replaceState({}, '', '/places/13');
  root = document.createElement('main'); document.body.append(root);
  sources.guide.mockReset().mockReturnValue(sample());
  sources.profile.mockReset().mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: original });
  sources.photos.mockReset().mockReturnValue([]);
});
afterEach(() => { bindTravelTargets(root, null); root.remove(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe('optional article photo bindings', () => {
  it('normalizes optional titles and keeps valid photos with absent or malformed bindings', () => {
    const rows = normalizeExtraPhotos([
      shot(1, '  文章 1  '), shot(2), { ...shot(3), guideTitle: '   ' }, { ...shot(4), guideTitle: 42 },
    ]);
    expect(rows).toHaveLength(4);
    expect(rows[0].guideTitle).toBe('文章 1');
    expect(rows.slice(1).every(row => !Object.hasOwn(row, 'guideTitle'))).toBe(true);
  });

  it('keeps multiple bound photos visible once with complete captions, dimensions, credits and native reciprocal links', () => {
    const photos = [shot(1, '文章 1'), shot(2, '文章 1'), shot(3, '文章 5'), shot(4)];
    sources.photos.mockReturnValue(photos);
    vi.stubEnv('BASE_URL', '/nested/atlas/');
    const page = mount();
    expect(page.querySelectorAll('.pf-extra-gallery img')).toHaveLength(4);
    expect(article(page, '文章 1')!.querySelectorAll('a[href^="#travel-photo-"]')).toHaveLength(2);
    for (const photo of photos) {
      const image = page.querySelector<HTMLImageElement>(`img[src="/nested/atlas${photo.url}"]`)!;
      expect(page.querySelectorAll(`img[src="/nested/atlas${photo.url}"]`)).toHaveLength(1);
      expect(image.width).toBe(600); expect(image.height).toBe(900);
      expect(image.alt).toBe(photo.alt);
      const caption = findTravelTarget(page, `#${travelAnchor('photo', photo.caption)}`)!;
      expect(caption.querySelector('.pf-extra-place')?.textContent).toBe(photo.caption);
      expect(caption.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${photo.author}`);
      expect(caption.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(photo.sourceUrl);
      expect(caption.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(photo.licenseUrl);
      if (photo.guideTitle) reciprocal(page, photo);
      else expect(caption.querySelector('a[href^="#travel-guide-"]')).toBeNull();
    }
    expect(page.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(original.url);
    expect(page.querySelectorAll('.pf-map-link')).toHaveLength(1);
    assertUniqueIds(page); assertVisibleImages(page);
    const remounted = mount();
    expect(remounted.querySelectorAll('.pf-extra-photo')).toHaveLength(4);
    expect(remounted.querySelectorAll('.lg-item a[href^="#travel-photo-"]')).toHaveLength(3);
    assertUniqueIds(remounted);
    expect(photos).toHaveLength(4);
  });

  it('keeps nonpeople photos in their original lead/gallery order regardless of article binding, including repeated mounts', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: undefined });
    const photos = [shot(1, '文章 1'), shot(2), shot(3, '不存在的文章'), shot(4, '文章 5')];
    sources.photos.mockReturnValue(photos);
    for (let index = 0; index < 2; index++) {
      const page = mount();
      expect(page.querySelector('.pf-extra-lead img')?.getAttribute('src')).toBe(photos[0].url);
      expect(Array.from(page.querySelectorAll('.pf-extra-gallery img'), image => image.getAttribute('src'))).toEqual(photos.slice(1).map(photo => photo.url));
      expect(page.querySelectorAll('.pf-extra-photo')).toHaveLength(4);
      expect(page.querySelector('.pf-hero-text')).toBeNull();
      reciprocal(page, photos[0]); reciprocal(page, photos[3]);
      expect(page.querySelectorAll('.lg-item a[href^="#travel-photo-"]')).toHaveLength(2);
      assertUniqueIds(page); assertVisibleImages(page);
    }
    expect(photos.map(photo => photo.url)).toEqual([1, 2, 3, 4].map(index => shot(index).url));
  });

  it('does not lose photos or add dangling links for invalid, unknown or wrong-county articles', () => {
    const guide = sample(); guide.items[0].url = 'javascript:alert(1)';
    sources.guide.mockReturnValue(guide);
    sources.photos.mockReturnValue([shot(1, '文章 1'), shot(2, '不存在的文章')]);
    let page = mount();
    expect(page.querySelectorAll('.pf-extra-gallery img')).toHaveLength(2);
    expect(article(page, '文章 1')).toBeNull();
    expect(page.querySelectorAll('a[href^="#travel-photo-"]')).toHaveLength(0);
    sources.guide.mockReturnValue({ ...sample(), code: '01' }); page = mount();
    expect(page.querySelectorAll('.pf-extra-gallery img')).toHaveLength(2);
    expect(page.querySelector('.pf-local-guide')).toBeNull();
  });

  it('uses the sole bound extra photo as a visible hero when no original hero exists', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: undefined });
    const photo = shot(1, '文章 5'); sources.photos.mockReturnValue([photo]);
    const page = mount();
    expect(page.querySelector('.pf-hero-text')).toBeNull();
    expect(page.querySelector('.pf-extra-lead img')).not.toBeNull();
    expect(page.querySelector('.pf-extra-gallery, #pf-extra-title')).toBeNull();
    reciprocal(page, photo); assertVisibleImages(page);
    expect(article(page, '文章 5')!.closest('details')!.open).toBe(true);
  });

  it('links a duplicate extra asset to the original credited hero without duplicating its figure or changing its anchor', () => {
    const photo = shot(1, '文章 1');
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: { ...original, url: photo.url } });
    sources.photos.mockReturnValue([photo]);
    const page = mount();
    expect(page.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
    expect(page.querySelector('.pf-photo-image')).not.toBeNull();
    expect(page.querySelector('.pf-extra-gallery')).toBeNull();
    const { caption } = reciprocal(page, photo, 'travel-photo-main');
    expect(caption.querySelector('.pf-caption-place')?.textContent).toBe(original.alt);
    expect(caption.querySelector('.pf-credit.pf-external')?.textContent).toContain(original.credit);
    assertUniqueIds(page); assertVisibleImages(page);
  });

  it.each(['gallery', 'lead', 'original'] as const)('preserves focused caption, reciprocal links and credits through %s image errors', slot => {
    const photo = shot(1, '文章 5'); sources.photos.mockReturnValue([photo]);
    if (slot === 'lead') sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: undefined });
    if (slot === 'original') sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: { ...original, url: photo.url } });
    const id = slot === 'original' ? 'travel-photo-main' : travelAnchor('photo', photo.caption);
    window.history.replaceState({}, '', `/places/13#${id}`);
    const page = mount();
    const { caption, back } = reciprocal(page, photo, id);
    expect(document.activeElement).toBe(caption);
    expect(Array.from(page.querySelectorAll<HTMLDetailsElement>('details.lg-category')).every(details => details.open)).toBe(true);
    expect(Array.from(page.querySelectorAll<HTMLDetailsElement>('figcaption details')).every(details => !details.open)).toBe(true);
    caption.closest('figure')!.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(findTravelTarget(page, window.location.hash)).toBe(caption);
    expect(document.activeElement).toBe(caption);
    expect(caption.closest('figure')?.classList.contains('pf-photo-text-only')).toBe(true);
    expect(caption.textContent).toContain('相片未能顯示');
    expect(caption.contains(back)).toBe(true);
    expect(caption.querySelector(slot === 'original' ? '.pf-credit.pf-external' : '.pf-extra-source')).not.toBeNull();
    if (slot !== 'original') expect(caption.querySelector('.pf-extra-license')).not.toBeNull();
    expect(page.querySelector('.pf-extra-gallery')).toBeNull();
    assertUniqueIds(page); assertVisibleImages(page);
  });

  it('native jumps focus the caption and return to only its bound disclosure, including a repeated return', async () => {
    const photo = shot(1, '文章 5'); sources.photos.mockReturnValue([photo]);
    const page = mount();
    const { entry, caption, jump, back } = reciprocal(page, photo);
    const details = entry.closest('details')!;
    expect(details.open).toBe(true);
    expect(details.querySelector('summary')!.textContent).toContain('收合');
    // Retain the manual closed-to-open reciprocal navigation regression.
    page.querySelectorAll<HTMLDetailsElement>('details.lg-category').forEach(detail => { detail.open = false; detail.dispatchEvent(new Event('toggle')); });
    const summaryText = details.querySelector('summary')!.textContent;
    jump.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(caption));
    expect(details.open).toBe(false);
    expect(window.location.hash).toBe(`#${caption.id}`);
    back.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(entry));
    expect(window.location.hash).toBe(`#${entry.id}`);
    expect(Array.from(page.querySelectorAll('details')).filter(details => details.open)).toEqual([details]);
    details.open = false;
    back.click();
    expect(details.open).toBe(true);
    expect(document.activeElement).toBe(entry);
    expect(details.querySelector('summary .lg-category-label')?.textContent).toBe('工藝（1）');
    expect(summaryText).toContain('展開');
    assertVisibleImages(page);
  });

  it.each(['gallery', 'lead', 'original'] as const)('moves a people-bound %s photo and caption into its article, including error and old-fragment focus', slot => {
    const guide = sample(); guide.items[4].category = 'athlete'; sources.guide.mockReturnValue(guide);
    const photo = shot(1, '文章 5'); sources.photos.mockReturnValue([photo]);
    if (slot === 'lead') sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: undefined });
    if (slot === 'original') sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: { ...original, url: photo.url } });
    const id = slot === 'original' ? 'travel-photo-main' : travelAnchor('photo', photo.caption);
    window.history.replaceState({}, '', `/places/13#${id}`);
    const page = mount(); const entry = article(page, '文章 5')!;
    const caption = findTravelTarget(page, `#${id}`)!;
    expect(entry.contains(caption)).toBe(true);
    expect(document.activeElement).toBe(caption);
    expect(entry.closest('details')!.open).toBe(true);
    expect(page.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
    expect(page.querySelectorAll('.pf-extra-gallery img, .pf-extra-lead img')).toHaveLength(0);
    if (slot === 'gallery') expect(page.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(original.url);
    else expect(page.querySelector('.pf-hero')?.classList.contains('pf-hero-text')).toBe(true);
    expect(entry.querySelector('a[href^="#travel-photo-"]')).toBeNull();
    caption.closest('figure')!.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(entry.contains(caption)).toBe(true);
    expect(document.activeElement).toBe(caption);
    expect(page.querySelector('.pf-photo-text-only')).toBeNull();
    expect(caption.querySelector(slot === 'original' ? '.pf-credit.pf-external' : '.pf-extra-source')).not.toBeNull();
    expect(caption.textContent).not.toContain('相片未能顯示');
    assertUniqueIds(page);
  });

  it('does not inherit photo links in custom profiles or interfere with another root', () => {
    const photo = shot(1, '文章 5'); sources.photos.mockReturnValue([photo]);
    const page = mount(); const { entry } = reciprocal(page, photo);
    const otherRoot = document.createElement('main'); document.body.append(otherRoot);
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], sourceUrl: 'https://example.jp/custom', photo: original });
    mountPrefecture(otherRoot, { cameras: [], doors: [] }, pref);
    expect(otherRoot.querySelector('.pf-local-guide, .pf-extra-photo')).toBeNull();
    expect(otherRoot.querySelectorAll('a[href^="#travel-photo-"]')).toHaveLength(0);
    expect(entry.closest('details')!.open).toBe(true);
    bindTravelTargets(otherRoot, null); otherRoot.remove();
  });

  it('leaves standalone guide snapshots unchanged with chapters open and credits closed', () => {
    const guide = sample(); guide.items.push({ ...guide.items[4] });
    const before = JSON.stringify(guide);
    const rendered = renderLocalGuide(pref, guide)!;
    expect(rendered.querySelectorAll('img, a[href^="#travel-photo-"]')).toHaveLength(0);
    expect(Array.from(rendered.querySelectorAll<HTMLDetailsElement>('details.lg-category')).every(details => details.open)).toBe(true);
    expect(JSON.stringify(guide)).toBe(before);
    assertUniqueIds(rendered);
  });
});
