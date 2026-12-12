// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { LocalGuide } from '../src/local-guide-data';
import type { ExtraPhoto } from '../src/extra-photos';
import type { Prefecture } from '../src/regions';
import { PREFECTURE_PROFILES } from '../src/prefecture-profiles.generated';

const sources = vi.hoisted(() => ({ guide: vi.fn(), profile: vi.fn(), sights: vi.fn(), photos: vi.fn() }));
vi.mock('../src/local-guide-data', () => ({ getLocalGuide: sources.guide }));
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: sources.profile }));
vi.mock('../src/prefecture-sights', () => ({ getPrefectureSights: sources.sights }));
vi.mock('../src/extra-photos', async importOriginal => ({
  ...await importOriginal<typeof import('../src/extra-photos')>(), getExtraPhotos: sources.photos,
}));
vi.mock('../src/prefecture-tourism', () => ({ getLocalTourism: () => undefined }));
vi.mock('../src/prefecture-resources', () => ({ getPrefectureResource: () => undefined }));
import { mountPrefecture } from '../src/prefecture-page';
import { renderLocalGuide } from '../src/local-guide';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, findTravelTarget, markTravelTarget } from '../src/travel-target';

const pref: Prefecture = { code: '13', ja: '東京都', zh: '東京都', regionId: 'kanto' };
const sight = { name: '河畔 / 東京 " & #', description: '具體景點介紹。', url: 'https://example.jp/sight', sourceName: '管理方' };
const photo = { url: '/photos/sample.webp', alt: '原有實景照片', credit: '照片作者', creditUrl: 'https://example.jp/photo' };
const sample = (): LocalGuide => ({
  code: '13', reading: 'とうきょうと', capital: '新宿區',
  population: { persons: 14000000, asOf: '2025-10-01', sourceLabel: '人口原表', url: 'https://example.jp/population' },
  area: { squareKilometers: 2199.94, asOf: '2026-07-01', sourceLabel: '國土地理院面積調', url: 'https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf', isReferenceValue: true },
  access: { text: '搭鐵路前往市中心。', sourceLabel: '官方交通', url: 'https://example.jp/access' },
  items: ['food', 'history', 'walk', 'festival', 'season', 'craft'].map((category, index) => ({
    category, title: `樣本特色 ${index + 1}`, text: `地方介紹 ${index + 1}。`, sourceLabel: `來源 ${index + 1}`, url: `https://example.jp/item-${index + 1}`,
  })),
});
const extra = (caption: string, index: number): ExtraPhoto => ({
  code: '13', url: `/photos/extra-${index}.webp`, caption, alt: `照片替代文字 ${index}`, author: '作者',
  sourceUrl: `https://example.jp/extra-${index}`, license: '公有領域', licenseUrl: 'https://example.jp/license', width: 600, height: 400,
});
let root: HTMLElement;
let frames: Map<number, FrameRequestCallback>;
let frameId: number;
let scroll: ReturnType<typeof vi.fn>;
const originalScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
function flushFrames(): void {
  // Take a snapshot: the second paint must execute on a separate frame.
  const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(0));
}
function hash(value: string): void {
  window.history.replaceState({}, '', `/places/13${value}`);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
function mount(): HTMLElement {
  mountPrefecture(root, { cameras: [], doors: [] }, pref);
  return root.querySelector<HTMLElement>('.pf-page')!;
}
beforeEach(() => {
  window.history.replaceState({}, '', '/places/13');
  root = document.createElement('main'); document.body.append(root);
  frames = new Map(); frameId = 0;
  vi.stubGlobal('requestAnimationFrame', vi.fn((callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; }));
  vi.stubGlobal('cancelAnimationFrame', vi.fn((id: number) => { frames.delete(id); }));
  scroll = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  sources.guide.mockReset().mockReturnValue(sample());
  sources.profile.mockReset().mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo });
  sources.sights.mockReset().mockReturnValue([sight]);
  sources.photos.mockReset().mockReturnValue([]);
});
afterEach(() => {
  bindTravelTargets(root, null); root.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
  if (originalScroll) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', originalScroll);
  else delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
});

describe('exact travel fragment destinations', () => {
  it('finds the real sight article using the same shared anchor and keeps its title/source intact', () => {
    const id = travelAnchor('sight', sight.name); hash(`#${id}`);
    const page = mount();
    const target = findTravelTarget(page, window.location.hash)!;
    expect(target.tagName).toBe('ARTICLE'); expect(target.className).toBe('pf-sight');
    expect(target.querySelector('h3 a')?.getAttribute('href')).toBe(sight.url);
    expect(document.activeElement).toBe(target);
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.textContent).toBe(pref.zh);
    expect(scroll.mock.instances).toEqual([target]);
    flushFrames(); flushFrames();
    expect(scroll.mock.instances).toEqual([target, target, target]);
  });

  it('reveals a deep guide result after delayed mounting without closing default-open sibling categories', async () => {
    hash(`#${travelAnchor('guide', sample().items[4].title)}`);
    await Promise.resolve();
    const page = mount();
    const target = findTravelTarget(page, window.location.hash)!;
    const ancestor = target.closest('details')!;
    expect(target.className).toBe('lg-item'); expect(ancestor.open).toBe(true);
    expect(Array.from(page.querySelectorAll<HTMLDetailsElement>('details.lg-category')).every(details => details.open)).toBe(true);
    expect(document.activeElement).toBe(target);
    expect(target.querySelector('h3')?.textContent).toBe(sample().items[4].title);
    expect(target.querySelector('a')?.getAttribute('href')).toBe(sample().items[4].url);
    ancestor.dispatchEvent(new Event('toggle'));
    expect(ancestor.querySelector('summary')?.textContent).toContain('收合');
    flushFrames(); flushFrames();
    expect(scroll.mock.instances.every(instance => instance === target)).toBe(true);
    expect(scroll.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(page.querySelectorAll('.lg-item')).toHaveLength(6);
    expect(page.querySelector('#travel-reading .pronunciation-player')).not.toBeNull();
  });

  it.each([
    ['#pf-title', 'H1', 'pf-title'], ['#travel-intro', 'P', 'pf-intro'],
    ['#travel-access', 'DIV', 'lg-arrival'], ['#travel-capital', 'DIV', 'lg-fact'],
    ['#travel-reading', 'DIV', 'lg-fact'], ['#travel-photo-main', 'FIGCAPTION', 'pf-photo-credit'],
  ])('places %s on the actual content and focuses it', (fragment, tag, className) => {
    hash(fragment); const page = mount(); const target = findTravelTarget(page, fragment)!;
    expect(target.tagName).toBe(tag); expect(target.classList.contains(className)).toBe(true);
    expect(document.activeElement).toBe(target); expect(target.tabIndex).toBe(-1);
    if (className === 'lg-fact') expect(target.querySelector('dt + dd')).not.toBeNull();
    if (fragment === '#travel-photo-main') expect(target.querySelector('details')?.open).toBe(false);
  });

  it.each(['hero', 'lead', 'gallery'])('retains the actual %s caption and focused anchor if its image fails', kind => {
    const shot = extra('河岸夜景', 1);
    if (kind !== 'hero') sources.photos.mockImplementation(() => [shot]);
    if (kind === 'lead') sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo: undefined });
    const id = kind === 'hero' ? 'travel-photo-main' : travelAnchor('photo', shot.caption);
    hash(`#${id}`); const page = mount();
    const caption = findTravelTarget(page, window.location.hash)!;
    const figure = caption.closest('figure')!;
    figure.querySelector('img')!.dispatchEvent(new Event('error'));
    expect(figure.isConnected).toBe(false); expect(findTravelTarget(page, window.location.hash)).toBe(caption);
    expect(caption.textContent).toContain(kind === 'hero' ? photo.alt : shot.caption);
    expect(caption.textContent).toContain('相片未能顯示'); expect(caption.querySelector('a')).not.toBeNull();
    expect(document.activeElement).toBe(caption);
  });

  it('targets named extra gallery and lead photo captions, not their image alt or licenses', () => {
    const photos = [extra('河岸夜景', 1), extra('町屋街道', 2)];
    sources.photos.mockImplementation(() => [...photos]);
    hash(`#${travelAnchor('photo', photos[1].caption)}`);
    let page = mount(); let target = findTravelTarget(page, window.location.hash)!;
    expect(target.tagName).toBe('FIGCAPTION'); expect(target.closest('.pf-extra-gallery')).not.toBeNull();
    expect(target.querySelector('.pf-extra-place')?.textContent).toBe(photos[1].caption);
    expect(target.querySelectorAll('a')).toHaveLength(2); expect(document.activeElement).toBe(target);
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    hash(`#${travelAnchor('photo', photos[0].caption)}`); page = mount(); target = findTravelTarget(page, window.location.hash)!;
    expect(target.closest('.pf-extra-lead')).not.toBeNull();
    expect(findTravelTarget(page, '#travel-photo-main')).toBeNull();
    expect(findTravelTarget(page, `#${travelAnchor('photo', photos[0].alt)}`)).toBeNull();
  });

  it('does not manufacture targets when the corresponding real content is absent', () => {
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'], intro: '' });
    const guide = { ...sample(), reading: '', capital: '', access: { text: '', sourceLabel: '', url: '' } };
    sources.guide.mockReturnValue(guide);
    const page = mount();
    for (const id of ['travel-intro', 'travel-access', 'travel-capital', 'travel-reading', 'travel-photo-main']) {
      expect(findTravelTarget(page, `#${id}`)).toBeNull();
    }
  });

  it('uses exact decoded id equality without treating URL text as a CSS query', () => {
    const page = mount();
    const query = vi.spyOn(page, 'querySelectorAll');
    const title = page.querySelector<HTMLElement>('#pf-title')!;
    expect(findTravelTarget(page, '#%70f-title')).toBe(title);
    for (const fragment of [null, '', '#', '#%E0%A4%A', '#pf-title-extra', '#pf-sights-title', '#lg-source-13-0', '#travel-guide-missing', '#pf-title, [data-travel-target]', '#pf-title%22%5D']) {
      expect(() => findTravelTarget(page, fragment)).not.toThrow();
      expect(findTravelTarget(page, fragment)).toBeNull();
    }
    expect(query.mock.calls.every(([selector]) => selector === '[data-travel-target]')).toBe(true);
    expect(findTravelTarget(null, '#pf-title')).toBeNull();
  });

  it('does not hijack unrelated current hashes or leave a stale deferred scroll', () => {
    hash('#travel-intro'); const page = mount(); const intro = findTravelTarget(page, '#travel-intro')!;
    const source = page.querySelector<HTMLAnchorElement>('.pf-guide')!; source.focus();
    hash('#pf-sights-title'); flushFrames(); flushFrames();
    expect(document.activeElement).toBe(source); expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.instances[0]).toBe(intro);
    hash('#lg-source-13-0'); hash('#malformed%'); hash('');
    expect(document.activeElement).toBe(source); expect(frames.size).toBe(0);
  });

  it('handles nested disclosures and repeated hash navigation without scrolling an old target', () => {
    const page = document.createElement('article'); page.className = 'pf-page';
    page.innerHTML = '<details><summary>Outer</summary><details><summary>Inner</summary><article></article></details></details><details><summary>Sibling</summary><article></article></details>';
    const articles = page.querySelectorAll('article');
    markTravelTarget(articles[0], 'travel-nested'); markTravelTarget(articles[1], 'travel-other');
    root.append(page); hash('#travel-nested'); bindTravelTargets(root, page);
    const details = page.querySelectorAll('details');
    expect(Array.from(details).map(detail => detail.open)).toEqual([true, true, false]);
    const focus = vi.spyOn(articles[1], 'focus'); hash('#travel-other');
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(details[2].open).toBe(true); const before = scroll.mock.calls.length;
    flushFrames(); flushFrames(); expect(scroll.mock.instances.slice(before)).toEqual([articles[1], articles[1]]);
    hash('#travel-other'); expect(document.activeElement).toBe(articles[1]);
    hash('#travel-nested'); expect(document.activeElement).toBe(articles[0]);
    details[1].open = false; details[1].dispatchEvent(new Event('toggle'));
    const closed = scroll.mock.calls.length; flushFrames(); flushFrames();
    expect(scroll).toHaveBeenCalledTimes(closed); expect(details[1].open).toBe(false);
  });

  it('reopens a closed current result on a repeated ordinary fragment click, not a modified click', () => {
    const fragment = `#${travelAnchor('guide', sample().items[4].title)}`;
    hash(fragment); const page = mount(); const target = findTravelTarget(page, fragment)!;
    const details = target.closest('details')!;
    const link = document.createElement('a'); link.href = fragment; link.textContent = '同一個結果'; page.append(link);
    details.open = false; details.dispatchEvent(new Event('toggle'));
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(details.open).toBe(false);
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(event);
    expect(details.open).toBe(true); expect(document.activeElement).toBe(target);
    expect(event.defaultPrevented).toBe(false); expect(window.location.hash).toBe(fragment);
  });

  it('removes old listeners and pending work on remount and disposes idempotently', () => {
    const add = vi.spyOn(window, 'addEventListener'); const remove = vi.spyOn(window, 'removeEventListener');
    hash('#travel-intro'); const first = mount(); const target = findTravelTarget(first, '#travel-intro')!;
    const second = mount(); expect(first.isConnected).toBe(false);
    hash('#travel-reading'); flushFrames(); flushFrames();
    expect(document.activeElement).toBe(findTravelTarget(second, '#travel-reading'));
    expect(scroll.mock.instances.filter(instance => instance === target)).toHaveLength(1);
    const dispose = bindTravelTargets(root, second); dispose(); dispose();
    const hashAdds = add.mock.calls.filter(([event]) => event === 'hashchange');
    const hashRemoves = remove.mock.calls.filter(([event]) => event === 'hashchange');
    expect(hashAdds).toHaveLength(3); expect(hashRemoves).toHaveLength(3);
    expect(hashRemoves.map(([, listener]) => listener)).toEqual(hashAdds.map(([, listener]) => listener));
    expect(frames.size).toBe(0);
  });

  it.each(['root', 'page'] as const)('cleans up when the %s is removed by another route', async removed => {
    const remove = vi.spyOn(window, 'removeEventListener'); hash('#travel-intro'); const page = mount();
    if (removed === 'root') root.remove(); else root.replaceChildren(document.createElement('p'));
    await Promise.resolve();
    expect(remove.mock.calls.filter(([event]) => event === 'hashchange')).toHaveLength(1);
    expect(frames.size).toBe(0);
    const before = scroll.mock.calls.length; hash('#pf-title'); flushFrames();
    expect(scroll).toHaveBeenCalledTimes(before);
  });

  it('has safe null/detached binding behavior and still renders standalone guide targets', () => {
    expect(() => bindTravelTargets(root, null)()).not.toThrow();
    const guide = renderLocalGuide(pref, sample())!;
    expect(findTravelTarget(guide, `#${travelAnchor('guide', sample().items[0].title)}`)?.className).toBe('lg-item');
    const add = vi.spyOn(window, 'addEventListener'); bindTravelTargets(root, guide)();
    expect(add.mock.calls.filter(([event]) => event === 'hashchange')).toHaveLength(0);
  });

  it('adds only scoped, non-animated inline target styling and scroll margin', () => {
    const css = readFileSync(`${process.cwd()}/src/place-edition.css`, 'utf8').split('/* Exact search destinations')[1];
    expect(css).toContain('.pf-page [data-travel-target]:target');
    expect(css).toContain('scroll-margin-block-start:'); expect(css).toContain(':focus-visible');
    expect(css).not.toMatch(/(?:animation|transition)(?:-[a-z-]+)?\s*:|position:\s*(?:fixed|absolute)|@keyframes/);
  });
});
