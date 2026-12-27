// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mountPrefecture } from '../src/prefecture-page';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { getPrefectureSights } from '../src/prefecture-sights';
import { getLocalTourism } from '../src/prefecture-tourism';
import { PREFECTURES } from '../src/regions';

const languages = { 'zh-Hant': '繁體中文', en: '英文', ja: '日文' };

describe('real prefecture pages', () => {
  it.each(PREFECTURES)('$zh links once to its local portal, national guide, approved official sources and scoped camera map', pref => {
    const root = document.createElement('main');
    window.history.replaceState({}, '', `/places/${pref.code}`);
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    const site = getLocalTourism(pref.code)!;
    const profile = getPrefectureProfile(pref.code);
    const sights = getPrefectureSights(pref.code);
    const anchors = Array.from(root.querySelectorAll<HTMLAnchorElement>('a'));
    const guides = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-tourism a'));
    const expectedGuides = [site.url, profile.sourceUrl, ...(profile.relatedLinks ?? []).map(link => link.url)];
    expect(guides.map(a => a.href)).toEqual(expectedGuides.map(url => new URL(url).href));
    expect(guides[0].textContent).toContain(`${pref.zh}觀光官網（${languages[site.language]}）`);
    expect(guides[1].textContent).toContain('日本政府觀光局指南');
    expect(anchors.filter(a => a.href === site.url || a.href === profile.sourceUrl)).toHaveLength(2);
    const shortcut = anchors.find(a => a.textContent === '景點與旅遊')!;
    expect(root.querySelector(shortcut.hash)).not.toBeNull();
    expect(root.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(profile.photo?.url);
    expect(sights).toHaveLength(pref.code === '22' ? 12 : 2);
    expect(Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-sight .pf-sight-source'), a => a.href)).toEqual(sights.map(s => s.url));
    const maps = anchors.filter(a => a.pathname.startsWith('/map/'));
    expect(maps).toHaveLength(1);
    expect(maps[0].textContent).toContain('LIVE CAM');
    expect(maps[0].pathname).toBe(`/map/${pref.regionId}`);
    expect(new URL(maps[0].href).searchParams.get('pref')).toBe(pref.code);
  });
});
