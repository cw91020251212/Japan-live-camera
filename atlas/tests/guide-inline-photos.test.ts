// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExtraPhoto } from '../src/extra-photos';
import type { LocalGuide } from '../src/local-guide-data';
const data = vi.hoisted(() => ({ guide: vi.fn() }));
vi.mock('../src/local-guide-data', () => ({ getLocalGuide: data.guide }));
import { createExtraPhoto } from '../src/extra-photos';
import { bindGuideInlinePhotos, type PersonPortraits } from '../src/guide-inline-photos';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, markTravelTarget } from '../src/travel-target';

const photo = (title: string, index: number): ExtraPhoto => ({ code: '13', guideTitle: title,
  url: `/photos/extra-inline-${index}.webp`, caption: `圖說 ${index}`, alt: `全幅 ${index}`, author: `作者 ${index}`,
  sourceUrl: `https://example.jp/photo-${index}`, license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: 600, height: 900 });
let page: HTMLElement;
let root: HTMLElement;
let dispose: (() => void) | undefined;
let callback: IntersectionObserverCallback;
let observed: Set<Element>;
class ReadingObserver {
  constructor(cb: IntersectionObserverCallback) { callback = cb; }
  observe(entry: Element) { observed.add(entry); }
  unobserve(entry: Element) { observed.delete(entry); }
  disconnect() { observed.clear(); }
}
function visible(entry: HTMLElement) {
  const rect = entry.getBoundingClientRect();
  callback([{ target: entry, isIntersecting: true, boundingClientRect: rect,
    intersectionRect: rect, rootBounds: null, intersectionRatio: 1, time: 0 }], {} as IntersectionObserver);
}
function setup(photos: ExtraPhoto[], folded = true, title = '人物故事', category = 'people'): HTMLElement {
  page = document.createElement('article'); page.className = 'pf-page';
  const gallery = document.createElement('section'); gallery.className = 'pf-extra-gallery';
  const entry = document.createElement('article'); entry.className = 'lg-item'; entry.setAttribute('aria-label', title);
  markTravelTarget(entry, travelAnchor('guide', title));
  entry.innerHTML = '<h3 class="lg-item-title">故事</h3><p class="lg-item-text">介紹</p>';
  for (const shot of photos) {
    const figure = createExtraPhoto(shot);
    const caption = figure.querySelector('figcaption')!;
    markTravelTarget(caption, travelAnchor('photo', shot.caption));
    const jump = document.createElement('a'); jump.href = `#${caption.id}`; jump.textContent = '看實景相片'; entry.append(jump);
    const back = document.createElement('a'); back.href = `#${entry.id}`; back.textContent = '返回文章'; caption.append(back);
    gallery.append(figure);
  }
  page.append(gallery);
  if (folded) {
    const details = document.createElement('details'); details.className = 'lg-category';
    details.innerHTML = '<summary>展開</summary>'; details.append(entry); page.append(details);
  } else page.append(entry);
  root.append(page);
  data.guide.mockReturnValue({ code: '13', items: [{ category, title }] } as LocalGuide);
  return entry;
}
function toggle(entry: HTMLElement, value: boolean) {
  const details = entry.closest('details')!; details.open = value; details.dispatchEvent(new Event('toggle'));
}
function unique() {
  const ids = Array.from(page.querySelectorAll('[id]'), item => item.id);
  expect(new Set(ids).size).toBe(ids.length);
}
beforeEach(() => {
  window.history.replaceState({}, '', '/places/13');
  observed = new Set();
  vi.stubGlobal('IntersectionObserver', ReadingObserver);
  root = document.createElement('main'); document.body.append(root);
});
afterEach(() => { dispose?.(); dispose = undefined; bindTravelTargets(root, null); root.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('progressive reading photos', () => {
  it('keeps a relocated original inside its story without creating a progressive duplicate', () => {
    const shots = [photo('歷史故事', 1)]; const entry = setup(shots, false, '歷史故事', 'history');
    const figure = page.querySelector('figure')!; const caption = figure.querySelector('figcaption')!;
    entry.querySelector('.lg-item-text')!.after(figure);
    dispose = bindGuideInlinePhotos(page, '13', shots, {}); visible(entry); visible(entry);
    expect(entry.querySelector('figure')).toBe(figure);
    expect(page.querySelectorAll('img')).toHaveLength(1);
    expect(entry.querySelector('.lg-inline-photos')).toBeNull();
    expect(caption.id).toBe(travelAnchor('photo', shots[0].caption));
    expect(caption.querySelector(`a[href="#${entry.id}"]`)).not.toBeNull(); unique();
  });

  it('keeps nonpeople scenery canonical and mounts progressive reading copies once when expanded', () => {
    const shots = [photo('人物故事', 1), photo('人物故事', 2)];
    const entry = setup(shots, true, '人物故事', 'walk');
    dispose = bindGuideInlinePhotos(page, '13', shots, {});
    expect(observed.has(entry)).toBe(false);
    visible(entry); expect(entry.querySelector('img')).toBeNull();
    expect(page.querySelectorAll('img')).toHaveLength(2);
    toggle(entry, true); expect(observed.has(entry)).toBe(true);
    expect(entry.querySelector('img')).toBeNull();
    visible(entry);
    expect(entry.querySelectorAll('img')).toHaveLength(2);
    expect(page.querySelectorAll('.pf-extra-gallery img')).toHaveLength(2);
    expect(entry.textContent).not.toContain('圖中是相關地點，並非人物肖像');
    const figure = entry.querySelector('figure')!;
    expect(figure.querySelector('.pf-extra-author')?.textContent).toBe('攝影：作者 1');
    expect(figure.querySelector('a.pf-extra-source')?.getAttribute('href')).toBe(shots[0].sourceUrl);
    expect(figure.querySelector('a.pf-extra-license')?.getAttribute('href')).toBe(shots[0].licenseUrl);
    expect(figure.querySelector('img')!.height).toBe(900);
    unique();
    const block = entry.querySelector('.lg-inline-photos');
    toggle(entry, false);
    expect(entry.querySelector('.lg-inline-photos')).toBe(block);
    expect(page.querySelectorAll('img')).toHaveLength(4);
    toggle(entry, true); visible(entry);
    expect(entry.querySelector('.lg-inline-photos')).toBe(block);
    expect(entry.querySelectorAll('img')).toHaveLength(2); unique();
  });

  it.each(['festival', 'food', 'castle', 'walk', 'history', 'craft'])('works for %s and already-open disclosures', category => {
    const shots = [photo('故事', 1)]; const entry = setup(shots, true, '故事', category);
    entry.closest('details')!.open = true;
    dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(observed.has(entry)).toBe(true); visible(entry);
    expect(entry.querySelector('img')).not.toBeNull(); unique();
  });

  it('inserts top-three / undisclosed story photos only on viewport intersection', () => {
    const shots = [photo('地方特色', 1)]; const entry = setup(shots, false, '地方特色', 'highlight');
    dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(page.querySelectorAll('img')).toHaveLength(1);
    expect(observed.has(entry)).toBe(true); visible(entry);
    expect(entry.querySelector('img')).not.toBeNull();
  });

  it('prioritizes published and legacy portraits using factual captions and links only external subjects', () => {
    const shots = [photo('人物故事', 1), photo('人物故事', 2), { ...photo('人物故事', 3), role: 'portrait' } as ExtraPhoto];
    const entry = setup(shots);
    const map: PersonPortraits = { '13': { '人物故事': { subject: '甲', sourceUrl: 'https://example.jp/person-a', photoUrl: shots[1].url,
      otherSubjects: [{ subject: '乙', sourceUrl: 'https://example.jp/person-b' }] } } };
    dispose = bindGuideInlinePhotos(page, '13', shots, map); toggle(entry, true); visible(entry);
    expect(Array.from(entry.querySelectorAll('img'), image => image.getAttribute('src'))).toEqual([shots[1].url, shots[2].url, shots[0].url]);
    expect(entry.querySelectorAll('.lg-portrait-source')).toHaveLength(1);
    expect(entry.querySelector('.lg-portrait-source')?.textContent).toContain('乙');
    expect(page.querySelectorAll('img')).toHaveLength(3);
    expect(page.querySelectorAll('.pf-extra-gallery img')).toHaveLength(0);
    expect(entry.querySelectorAll('figure .lg-inline-photo-note')).toHaveLength(0);
    expect(entry.textContent).not.toContain('人物肖像');
    expect(entry.querySelectorAll('.pf-extra-place')).toHaveLength(3);
    unique();
  });

  it('does not repeat a primary source when the embedded portrait replaces a stale mapped photo', () => {
    const shots = [{ ...photo('人物故事', 1), role: 'portrait' } as ExtraPhoto];
    const entry = setup(shots);
    dispose = bindGuideInlinePhotos(page, '13', shots, { '13': { '人物故事': {
      subject: '本人', sourceUrl: 'https://example.jp/retired-source', photoUrl: '/photos/retired.webp',
    } } });
    expect(entry.querySelectorAll('img')).toHaveLength(1);
    expect(entry.querySelector('.lg-portrait-source')).toBeNull();
    expect(entry.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(shots[0].sourceUrl);
  });

  it('uses verified external source without embedding an unlicensed portrait; rejects unsafe links', () => {
    const entry = setup([]);
    dispose = bindGuideInlinePhotos(page, '13', [], { '13': { '人物故事': { subject: '本人', sourceUrl: 'https://example.jp/verified' } } });
    toggle(entry, true); visible(entry);
    expect(entry.querySelector('img')).toBeNull();
    expect(entry.querySelector('.lg-portrait-source')?.textContent).toContain('本人');
    expect(entry.querySelector('.lg-portrait-source')?.textContent).toBe('查看本人的照片 ↗');
    expect(entry.textContent).not.toContain('本頁未刊載');
    dispose();
    dispose = bindGuideInlinePhotos(page, '13', [], { '13': { '人物故事': { subject: '本人', sourceUrl: 'javascript:alert(1)' } } });
    visible(entry);
    expect(entry.querySelector('.lg-portrait-source')).toBeNull();
    expect(entry.querySelector('.lg-inline-photos')).toBeNull();
    expect(entry.textContent).not.toContain('未有可在本頁刊載');
  });

  it('places the photo immediately after its story paragraph', () => {
    const shots = [photo('人物故事', 1)]; const entry = setup(shots);
    const text = entry.querySelector('.lg-item-text')!;
    dispose = bindGuideInlinePhotos(page, '13', shots); toggle(entry, true); visible(entry);
    expect(text.nextElementSibling?.className).toBe('lg-inline-photos');
  });

  it('shows an original hero inline without cloning its target IDs or changing native attribution', () => {
    const entry = setup([], true, '風景故事', 'walk');
    const hero = document.createElement('figure'); hero.className = 'pf-photo';
    hero.innerHTML = '<img class="pf-photo-image" src="/photos/hero.webp" alt="完整風景"><figcaption class="pf-photo-credit"><details class="pf-attribution"><summary>出處</summary><a href="https://example.jp/original-author">原作者</a><a href="https://example.jp/license">原授權</a></details></figcaption>';
    const caption = hero.querySelector('figcaption')!; markTravelTarget(caption, 'travel-photo-main');
    const back = document.createElement('a'); back.href = `#${entry.id}`; caption.append(back);
    const jump = document.createElement('a'); jump.href = '#travel-photo-main'; entry.append(jump);
    page.prepend(hero);
    dispose = bindGuideInlinePhotos(page, '13', []); toggle(entry, true); visible(entry);
    expect(entry.querySelector('img')?.getAttribute('src')).toBe('/photos/hero.webp');
    expect(entry.querySelector('figcaption')?.id).toBe('');
    expect(entry.querySelector('details summary')?.textContent).toBe('出處');
    expect(entry.querySelector('figcaption')?.textContent).toContain('原作者原授權');
    expect(page.querySelectorAll('.pf-photo-image')).toHaveLength(1);
    expect(page.querySelector('#travel-photo-main')).toBe(caption);
    unique();
  });

  it.each(['people', 'athlete'])('keeps %s photos and their old anchors solely inside the article before and after opening', category => {
    const shots = [photo('人物故事', 1), photo('人物故事', 2)];
    const entry = setup(shots, true, '人物故事', category);
    const canonical = page.querySelector<HTMLElement>('figcaption')!;
    const scroll = vi.fn(); canonical.scrollIntoView = scroll;
    dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(entry.closest('details')!.open).toBe(false);
    expect(entry.contains(canonical)).toBe(true);
    expect(page.querySelectorAll('img')).toHaveLength(2);
    expect(page.querySelector('.pf-extra-gallery')).toBeNull();
    expect(entry.querySelector('a[href^="#travel-photo-"]')).toBeNull();
    expect(canonical.querySelector('a[href^="#travel-guide-"]')).toBeNull();
    bindTravelTargets(root, page);
    window.history.replaceState({}, '', `#${canonical.id}`); window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(entry.closest('details')!.open).toBe(true);
    expect(document.activeElement).toBe(canonical);
    expect(scroll).toHaveBeenCalled();
    toggle(entry, false);
    expect(entry.querySelectorAll('img')).toHaveLength(2);
    const link = document.createElement('a'); link.href = `#${canonical.id}`; page.append(link);
    link.click();
    expect(entry.closest('details')!.open).toBe(true);
    expect(document.activeElement).toBe(canonical);
    entry.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(entry.querySelectorAll('img')).toHaveLength(1);
    expect(entry.querySelector('.pf-extra-license')).not.toBeNull();
    expect(page.querySelector('.pf-extra-gallery img')).toBeNull();
    expect(entry.textContent).not.toContain('相片未能顯示');
    dispose(); dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(page.querySelectorAll('img')).toHaveLength(1);
    expect(entry.contains(canonical)).toBe(true);
    unique();
  });

  it('mounts an already-open legacy image once on measured scroll, never while unseen or manually closed', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const shots = [photo('地方特色', 1)];
    const entry = setup(shots, true, '地方特色', 'walk');
    entry.closest('details')!.open = true;
    const rect = vi.spyOn(entry, 'getBoundingClientRect');
    rect.mockReturnValue({ width: 600, height: 300, top: 4000, bottom: 4300 } as DOMRect);
    dispose = bindGuideInlinePhotos(page, '13', shots);
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(entry.querySelector('img')).toBeNull();
    toggle(entry, false);
    rect.mockReturnValue({ width: 600, height: 300, top: 100, bottom: 400 } as DOMRect);
    window.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(entry.closest('details')!.open).toBe(false);
    expect(entry.querySelector('img')).toBeNull();
    toggle(entry, true);
    await vi.waitFor(() => expect(entry.querySelector('img')).not.toBeNull());
    const image = entry.querySelector('img');
    toggle(entry, false);
    window.dispatchEvent(new Event('scroll'));
    expect(entry.closest('details')!.open).toBe(false);
    toggle(entry, true);
    window.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(entry.querySelectorAll('img')).toHaveLength(1);
    expect(entry.querySelector('img')).toBe(image);
    unique();
  });

  it('uses real measured viewport fallback and cleans up when remounted', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const shots = [photo('地方特色', 1)]; const entry = setup(shots, false, '地方特色', 'highlight');
    vi.spyOn(entry, 'getBoundingClientRect').mockReturnValue({ width: 600, height: 300, top: 100, bottom: 400 } as DOMRect);
    dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(entry.querySelector('img')).toBeNull();
    await vi.waitFor(() => expect(entry.querySelector('img')).not.toBeNull());
    dispose = bindGuideInlinePhotos(page, '13', shots);
    expect(entry.querySelector('img')).toBeNull();
    await vi.waitFor(() => expect(entry.querySelectorAll('img')).toHaveLength(1));
    root.replaceChildren();
    await vi.waitFor(() => expect(entry.querySelector('.lg-inline-photos')).toBeNull());
  });
});
