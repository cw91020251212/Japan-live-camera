// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFECTURES } from '../src/regions';
import { getLocalGuide } from '../src/local-guide-data';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, findTravelTarget } from '../src/travel-target';
const sources = vi.hoisted(() => ({ photos: vi.fn() }));
vi.mock('../src/extra-photos', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/extra-photos')>();
  sources.photos.mockImplementation(actual.getExtraPhotos);
  return { ...actual, getExtraPhotos: sources.photos };
});
import { getExtraPhotos } from '../src/extra-photos';
import { mountPrefecture } from '../src/prefecture-page';

let root: HTMLElement;
function mount(code: string, fragment = '') {
  window.history.replaceState({}, '', `/places/${code}/${fragment}`);
  mountPrefecture(root, { cameras: [], doors: [] }, PREFECTURES.find(pref => pref.code === code)!);
  return root.querySelector<HTMLElement>('.pf-page')!;
}
beforeEach(() => { root = document.createElement('main'); document.body.append(root); });
afterEach(() => { bindTravelTargets(root, null); root.remove(); vi.clearAllMocks(); });

const peopleCounties = PREFECTURES.filter(pref => getExtraPhotos(pref.code).some(photo => getLocalGuide(pref.code)?.items.some(item =>
  ['people', 'athlete'].includes(item.category) && item.title === photo.guideTitle)));

describe('people photos belong to their real articles, not the open gallery', () => {
  it.each(peopleCounties.map(pref => pref.code))('keeps every bound people/athlete photo once in %s, including legacy portraits and related places', code => {
    const guide = getLocalGuide(code)!;
    const photos = getExtraPhotos(code).filter(photo => guide.items.some(item => ['people', 'athlete'].includes(item.category) && item.title === photo.guideTitle));
    const page = mount(code);
    expect(Array.from(page.querySelectorAll<HTMLDetailsElement>('details.lg-category')).every(details => details.open)).toBe(true);
    for (const photo of photos) {
      const entry = findTravelTarget(page, `#${travelAnchor('guide', photo.guideTitle!)}`)!;
      const caption = findTravelTarget(page, `#${travelAnchor('photo', photo.caption)}`)!;
      expect(entry, photo.guideTitle).not.toBeNull();
      expect(page.querySelectorAll(`[id="${entry.id}"]`)).toHaveLength(1);
      expect(entry.contains(caption)).toBe(true);
      expect(entry.querySelectorAll('.lg-item-text')).toHaveLength(1);
      expect(entry.querySelectorAll('figure')).toHaveLength(new Set(photos.filter(candidate => candidate.guideTitle === photo.guideTitle).map(candidate => candidate.url)).size);
      const image = caption.closest('figure')!.querySelector('img')!;
      expect(image.getAttribute('src')).toBe(photo.url);
      expect(page.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
      expect(image.closest('.pf-extra-gallery, .pf-hero')).toBeNull();
      expect(caption.querySelector('.pf-extra-place')?.textContent).toBe(photo.caption);
      expect(caption.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(photo.sourceUrl);
      expect(caption.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(photo.licenseUrl);
      expect(caption.querySelector('.lg-inline-photo-note')).toBeNull();
      expect(entry.querySelector('a[href^="#travel-photo-"]')).toBeNull();
      const item = guide.items.find(item => item.title === photo.guideTitle)!;
      const highlighted = guide.areas?.length ? item.area === 'statewide' : guide.items.indexOf(item) < 3;
      const details = entry.closest<HTMLDetailsElement>('details.lg-category');
      if (highlighted) {
        // Original opening topics (including Tottori's Mizuki story) stay visible.
        expect(details).toBeNull();
        expect(entry.closest('details, [hidden]')).toBeNull();
        expect(entry.closest(guide.areas?.length ? '.lg-highlights' : '.lg-highlight-list')).not.toBeNull();
      } else {
        expect(details).not.toBeNull();
        details!.open = false; details!.dispatchEvent(new Event('toggle'));
        expect(details!.open).toBe(false);
        details!.open = true; details!.dispatchEvent(new Event('toggle'));
        expect(page.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
        details!.open = false; details!.dispatchEvent(new Event('toggle'));
      }
      expect(page.querySelectorAll(`img[src="${photo.url}"]`)).toHaveLength(1);
      expect(entry.contains(caption)).toBe(true);
    }
    const hero = getPrefectureProfile(code).photo;
    if (hero) expect(page.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(hero.url);
    const ids = Array.from(page.querySelectorAll('[id]'), node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('Gifu has one Naoko story, one intended figure, and an independent historical scenery intro', () => {
    const title = '高橋尚子：長良川畔的金牌足印';
    expect(getLocalGuide('21')!.items.filter(item => item.title === title)).toHaveLength(1);
    const page = mount('21');
    const entry = findTravelTarget(page, `#${travelAnchor('guide', title)}`)!;
    expect(page.querySelectorAll('.lg-item[aria-label="高橋尚子：長良川畔的金牌足印"]')).toHaveLength(1);
    expect(entry.querySelectorAll('.lg-item-text')).toHaveLength(1);
    expect(entry.querySelectorAll('figure')).toHaveLength(getExtraPhotos('21').filter(photo => photo.guideTitle === title).length);
    expect(page.querySelector('.pf-intro')?.textContent).not.toContain('高橋尚子');
    expect(page.querySelector('.pf-intro')?.textContent).toBe(getPrefectureProfile('21').intro);
    expect(page.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(getPrefectureProfile('21').photo!.url);
    expect(page.querySelector('.pf-extra-gallery')?.textContent ?? '').not.toContain('高橋尚子');
  });

  it.each(['changed-caption', 'external-only'])('retains the shared retired Gifu photo URL with %s without closing default-open chapters', mode => {
    const title = '高橋尚子：長良川畔的金牌足印';
    const current = getExtraPhotos('21');
    const personPhoto = current.find(photo => photo.guideTitle === title);
    sources.photos.mockReturnValueOnce(mode === 'external-only' ? current.filter(photo => photo.guideTitle !== title)
      : current.map(photo => photo.guideTitle === title ? { ...photo, caption: '高橋尚子在賽事現場。' } : photo));
    const oldHash = `#${travelAnchor('photo', '高橋尚子正在參加馬拉松。')}`;
    const scroll = vi.spyOn(HTMLElement.prototype, 'focus');
    const page = mount('21', oldHash);
    const entry = findTravelTarget(page, `#${travelAnchor('guide', title)}`)!;
    expect(findTravelTarget(page, oldHash)).toBe(entry);
    expect(document.activeElement).toBe(entry);
    expect(scroll).toHaveBeenCalledWith({ preventScroll: true }); scroll.mockRestore();
    expect(Array.from(page.querySelectorAll<HTMLDetailsElement>('.lg-category')).every(details => details.open)).toBe(true);
    if (mode === 'external-only') {
      expect(entry.querySelector('img:not(.pf-sight-video-thumbnail)')).toBeNull();
      expect(entry.querySelector('.pf-sight-video-thumbnail')).not.toBeNull();
      expect(entry.querySelectorAll('.lg-portrait-source')).toHaveLength(1);
      expect(entry.querySelector('.lg-portrait-source')?.textContent).toBe('查看高橋尚子的照片 ↗');
      expect(entry.textContent).not.toMatch(/人物肖像|未刊載|未有可|並非人物/);
    } else if (personPhoto) {
      const caption = findTravelTarget(page, `#${travelAnchor('photo', '高橋尚子在賽事現場。')}`)!;
      expect(entry.contains(caption)).toBe(true);
    }
    entry.closest('details')!.open = false;
    const link = document.createElement('a'); link.href = oldHash; page.append(link); link.click();
    expect(entry.closest('details')!.open).toBe(true);
    expect(document.activeElement).toBe(entry);
    expect(window.location.hash).toBe(oldHash);
  });
});
