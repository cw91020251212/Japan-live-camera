// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtraPhoto } from '../src/extra-photos';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, findTravelTarget } from '../src/travel-target';

const sources = vi.hoisted(() => ({ photos: vi.fn(), profile: vi.fn(), guide: vi.fn() }));
vi.mock('../src/extra-photos', async importOriginal => ({
  ...await importOriginal<typeof import('../src/extra-photos')>(), getExtraPhotos: sources.photos,
}));
vi.mock('../src/prefecture-profiles', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/prefecture-profiles')>();
  sources.profile.mockImplementation(actual.getPrefectureProfile);
  return { ...actual, getPrefectureProfile: sources.profile };
});
vi.mock('../src/local-guide-data', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/local-guide-data')>();
  sources.guide.mockImplementation(actual.getLocalGuide);
  return { ...actual, getLocalGuide: sources.guide };
});
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { getLocalGuide } from '../src/local-guide-data';
import { getGuideHeroTitle } from '../src/guide-hero-links';
import { mountPrefecture } from '../src/prefecture-page';

const expected: Record<string, string> = {
  '01': '小樽運河', '02': '弘前公園櫻花', '06': '銀山溫泉街・白銀橋散步',
  '11': '長瀞岩疊', '12': '佐原大祭', '20': '松本城現存天守',
  '27': '大阪城天守閣', '28': '砥峰高原', '37': '寒霞溪',
};
let root: HTMLElement;
function mount(code: string) {
  window.history.replaceState({}, '', `/places/${code}`);
  mountPrefecture(root, { cameras: [], doors: [] }, PREFECTURES.find(pref => pref.code === code)!);
  return root.querySelector<HTMLElement>('.pf-page')!;
}
function uniqueIds(page: HTMLElement) {
  const ids = Array.from(page.querySelectorAll('[id]'), node => node.id);
  expect(new Set(ids).size).toBe(ids.length);
}
beforeEach(() => {
  root = document.createElement('main'); document.body.append(root);
  sources.photos.mockReset().mockReturnValue([]);
});
afterEach(() => { bindTravelTargets(root, null); root.remove(); vi.clearAllMocks(); });

describe('actual original hero article allowlist', () => {
  it('stores exactly nine reviewed code-to-title strings separately from media data', () => {
    const links = JSON.parse(readFileSync('data/guide-hero-links.json', 'utf8'));
    expect(links).toEqual(expected);
    expect(Object.keys(links)).toHaveLength(9);
    const originalHeroes = PREFECTURES.filter(pref => getPrefectureProfile(pref.code).photo);
    expect(originalHeroes).toHaveLength(28);
    expect(originalHeroes.filter(pref => !Object.hasOwn(links, pref.code))).toHaveLength(19);
    expect(getGuideHeroTitle('99', undefined)).toBeUndefined();
    expect(getGuideHeroTitle('toString', getPrefectureProfile('01').photo)).toBeUndefined();
    for (const [code, title] of Object.entries(links)) {
      expect(code).toMatch(/^\d{2}$/);
      expect(typeof title).toBe('string');
      expect(getLocalGuide(code)!.items.filter(item => item.title === title)).toHaveLength(1);
    }
  });

  it.each(PREFECTURES.map(pref => pref.code))('links only the exact original subject in %s, preserving its rendering and attribution', code => {
    const original = getPrefectureProfile(code).photo;
    const page = mount(code);
    const caption = page.querySelector<HTMLElement>('#travel-photo-main');
    expect(getGuideHeroTitle(code, original)).toBe(expected[code]);
    const jumps = page.querySelectorAll<HTMLAnchorElement>('.lg-item a[href="#travel-photo-main"]');
    expect(jumps).toHaveLength(expected[code] ? 1 : 0);
    if (original) {
      expect(page.querySelectorAll('.pf-photo-image')).toHaveLength(1);
      expect(page.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(original.url);
      expect(caption?.querySelector('.pf-caption-place')?.textContent).toBe(original.alt);
      expect(caption?.querySelector('.pf-credit.pf-external')?.textContent).toContain(original.credit);
      expect(caption?.querySelector('.pf-credit.pf-external')?.getAttribute('href')).toBe(original.creditUrl);
      expect(caption?.querySelector('.pf-license')?.getAttribute('href')).toBe(original.licenseUrl);
      expect(caption?.closest('details')).toBeNull();
    }
    if (expected[code]) {
      const entry = findTravelTarget(page, `#${travelAnchor('guide', expected[code])}`)!;
      expect(entry.matches('article.lg-item')).toBe(true);
      expect(entry.getAttribute('aria-label')).toBe(expected[code]);
      expect(entry.contains(jumps[0])).toBe(true);
      expect(jumps[0].textContent).toBe(`看實景相片（${original!.alt}）`);
      const back = caption!.querySelector<HTMLAnchorElement>(`a[href="#${entry.id}"]`)!;
      expect(back.textContent).toBe(`返回文章：${expected[code]}`);
      expect(back.hasAttribute('target')).toBe(false);
      expect(jumps[0].hasAttribute('target')).toBe(false);
      expect(caption!.querySelectorAll('a[href^="#travel-guide-"]')).toHaveLength(1);
      // Article-owned imagery has its own exact inventory in place-edition.test.ts.
      expect(Array.from(entry.querySelectorAll('img')).filter(image => !image.closest('.pf-article-photo'))).toHaveLength(0);
    } else expect(caption?.querySelector('a[href^="#travel-guide-"]') ?? null).toBeNull();
    uniqueIds(page);
  });

  it('rejects replaced photos even when they retain the original profile source', () => {
    const original = getPrefectureProfile('01');
    for (const key of ['url', 'alt', 'credit', 'creditUrl', 'licenseUrl'] as const) {
      expect(getGuideHeroTitle('01', { ...original.photo!, [key]: 'replacement' })).toBeUndefined();
    }
    sources.profile.mockReturnValueOnce({ ...original, photo: { ...original.photo!, alt: '一般北海道風景' } });
    expect(mount('01').querySelectorAll('.lg-item a[href="#travel-photo-main"]')).toHaveLength(0);
    sources.profile.mockReturnValueOnce({ ...original, sourceUrl: 'https://example.jp/custom' });
    const custom = mount('01');
    expect(custom.querySelector('.pf-local-guide')).toBeNull();
    expect(custom.querySelectorAll('a[href^="#travel-guide-"]')).toHaveLength(0);
  });

  it('does not bind missing, invalid or wrong-prefecture articles', () => {
    const guide = getLocalGuide('01')!;
    for (const replacement of [
      { ...guide, items: guide.items.filter(item => item.title !== expected['01']) },
      { ...guide, items: guide.items.map(item => item.title === expected['01'] ? { ...item, url: 'javascript:alert(1)' } : item) },
      { ...guide, code: '02' },
    ]) {
      sources.guide.mockReturnValueOnce(replacement);
      const page = mount('01');
      expect(page.querySelectorAll('.lg-item a[href="#travel-photo-main"]')).toHaveLength(0);
      expect(page.querySelector('#travel-photo-main a[href^="#travel-guide-"]')).toBeNull();
    }
  });

  it('deduplicates imported references to the same hero and survives errors and repeated mounts', async () => {
    const original = getPrefectureProfile('01').photo!;
    const extra: ExtraPhoto = {
      code: '01', url: original.url, caption: original.alt, alt: original.alt, author: 'same asset',
      sourceUrl: original.creditUrl, license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      width: 600, height: 900, guideTitle: expected['01'],
    };
    sources.photos.mockReturnValue([extra, { ...extra }]);
    for (let index = 0; index < 2; index++) {
      const page = mount('01');
      expect(page.querySelectorAll('.pf-hero img')).toHaveLength(1);
      expect(page.querySelectorAll(`img[src="${original.url}"]`)).toHaveLength(1);
      expect(Array.from(page.querySelectorAll('img')).filter(image => !image.closest('.pf-article-photo, .pf-sight-photo'))).toHaveLength(1);
      expect(page.querySelectorAll('.lg-item a[href="#travel-photo-main"]')).toHaveLength(1);
      const caption = page.querySelector<HTMLElement>('#travel-photo-main')!;
      const jump = page.querySelector<HTMLAnchorElement>('.lg-item a[href="#travel-photo-main"]')!;
      const back = caption.querySelector<HTMLAnchorElement>('a[href^="#travel-guide-"]')!;
      jump.click();
      await vi.waitFor(() => expect(document.activeElement).toBe(caption));
      page.querySelector('.pf-photo-image')!.dispatchEvent(new Event('error'));
      expect(document.activeElement).toBe(caption);
      expect(caption.closest('.pf-photo-text-only')).not.toBeNull();
      expect(caption.querySelector('.pf-credit.pf-external')?.getAttribute('href')).toBe(original.creditUrl);
      expect(caption.querySelector('.pf-license')?.getAttribute('href')).toBe(original.licenseUrl);
      expect(caption.textContent).toContain('相片未能顯示');
      back.click();
      const entry = findTravelTarget(page, back.getAttribute('href')!)!;
      await vi.waitFor(() => expect(document.activeElement).toBe(entry));
      expect(entry.closest('details')!.open).toBe(true);
      expect(caption.querySelectorAll('a[href^="#travel-guide-"]')).toHaveLength(1);
      uniqueIds(page);
    }
  });
});
