// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { PREFECTURES } from '../src/regions';
import { getLocalGuide } from '../src/local-guide-data';
import { appendMascotStoryShortcuts, createLocalGuide, renderLocalGuide } from '../src/local-guide';
import { getArticlePhotos } from '../src/article-photos';
import { mountPrefecture } from '../src/prefecture-page';
import { bindTravelTargets, findTravelTarget } from '../src/travel-target';
import { travelAnchor } from '../src/travel-anchor';
import { OFFICIAL_GUIDE_MEDIA } from '../src/official-guide-media';

let root: HTMLElement;
const pref = PREFECTURES.find(value => value.code === '11')!;
beforeEach(() => {
  root = document.createElement('main'); document.body.append(root);
  window.history.replaceState({}, '', '/places/11');
});
afterEach(() => { bindTravelTargets(root, null); root.remove(); vi.restoreAllMocks(); });

describe('mascot story discoverability', () => {
  it.each(PREFECTURES)('provides a clearly named header link to the actual story in county $code without copying an image', county => {
      window.history.replaceState({}, '', `/places/${county.code}`);
      mountPrefecture(root, { cameras: [], doors: [] }, county);
      const expected = getLocalGuide(county.code)!.items.filter(item => item.category === 'mascot');
      expect(expected.length).toBeGreaterThan(0);
      const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-hero .pf-shortcuts .lg-mascot-shortcut'));
      expect(links).toHaveLength(expected.length);
      for (const [index, link] of links.entries()) {
        const title = expected[index].title;
        expect(link.textContent).toBe(`睇吉祥物：${title.split(/[：:]/, 1)[0]}`);
        expect(link.getAttribute('aria-label')).toContain(title);
        expect(link.target).toBe('');
        expect(link.getAttribute('href')).toBe(`#${travelAnchor('guide', title)}`);
        const article = findTravelTarget(root, link.hash)!;
        expect(article.matches('article.lg-item[data-mascot-story]')).toBe(true);
        expect(article.querySelector('h3')?.textContent).toBe(title);
        expect(article.getAttribute('aria-label')).toBe(title);
        expect(article.tabIndex).toBe(-1);
        expect(root.querySelectorAll(`[id="${article.id}"]`)).toHaveLength(1);
        expect(link.querySelector('img, iframe')).toBeNull();
      }
      expect(root.querySelector('.pf-shortcuts img, .pf-shortcuts iframe')).toBeNull();
  }, 20000);

  it('reveals, focuses and scrolls the exact Saitama story, including repeated navigation after collapse', () => {
    const scroll = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    const link = root.querySelector<HTMLAnchorElement>('.lg-mascot-shortcut')!;
    const article = findTravelTarget(root, link.hash)!;
    const chapter = article.closest('details')!;
    chapter.open = false;
    window.history.replaceState({}, '', `/places/11${link.hash}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(chapter.open).toBe(true);
    expect(document.activeElement).toBe(article);
    expect(scroll.mock.instances.at(-1)).toBe(article);
    chapter.open = false;
    link.click();
    expect(chapter.open).toBe(true);
    expect(document.activeElement).toBe(article);
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });

  it('keeps genuine approved local images once beside their exact stories and removes redundant official image link', () => {
    for (const county of PREFECTURES) {
      const guide = createLocalGuide(county)!;
      for (const article of Array.from(guide.querySelectorAll<HTMLElement>('article[data-mascot-story]'))) {
        const title = article.getAttribute('aria-label')!;
        const approved = getArticlePhotos(county.code).filter(item => item.kind === 'guide' && item.title === title);
        const images = Array.from(article.querySelectorAll<HTMLImageElement>('.pf-article-photo img'));
        expect(images).toHaveLength(approved.length);
        images.forEach((image, index) => {
          expect(image.getAttribute('src')).toBe(import.meta.env.BASE_URL + approved[index].photo.url.slice(1));
          expect(image.alt).toBe(approved[index].photo.alt);
          expect(guide.querySelectorAll(`img[src="${image.getAttribute('src')}"]`)).toHaveLength(1);
          expect(image.closest('figure')?.previousElementSibling?.className).toBe('lg-item-text');
          expect(image.closest('figure')?.getAttribute('data-article-photo')).toBe(`${county.code}:guide:${title}`);
        });
        if (images.length) expect(article.querySelector('.lg-mascot-image-fallback')).toBeNull();
        else expect(article.querySelector('.pf-article-photo')).toBeNull();
        const officialVideo = OFFICIAL_GUIDE_MEDIA.find(media => media.code === county.code && media.articleTitle === title);
        const preview = article.querySelector<HTMLImageElement>('.lg-official-media-load img');
        if (officialVideo) expect(preview?.src).toBe(`https://i.ytimg.com/vi/${officialVideo.previewVideoId}/hqdefault.jpg`);
        else expect(preview).toBeNull();
      }
    }
    const saitama = createLocalGuide(pref)!;
    expect(saitama.querySelector('article[data-mascot-story] .pf-article-photo img')).not.toBeNull();
  });

  it('keeps a meaningful source-image link when no static photo exists and never labels video as photo', () => {
    const county = PREFECTURES.find(value => value.code === '21')!;
    const article = createLocalGuide(county)!.querySelector('article[data-mascot-story]')!;
    expect(article.querySelector('.pf-article-photo img')).toBeNull();
    const quoted = article.querySelector('section[data-editorial-quotation="21"] figure.lg-design-quotation img');
    if (quoted) {
      expect(quoted.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
      expect(quoted.getAttribute('alt')).toContain('ミナモ');
      expect(article.querySelector('.lg-mascot-image-fallback')).toBeNull();
    } else if (article.querySelector('.lg-mascot-static-embed img')) expect(article.querySelector('.lg-mascot-image-fallback')).toBeNull();
    else expect(article.textContent).toContain('看官方角色圖片');
    for (const media of OFFICIAL_GUIDE_MEDIA) {
      const guide = createLocalGuide(PREFECTURES.find(value => value.code === media.code)!)!;
      const supplement = guide.querySelector<HTMLDetailsElement>('.lg-official-media-supplement')!;
      expect(supplement.open).toBe(false);
      expect(supplement.querySelector('summary')?.textContent).toBe('補充：官方影片（非照片）');
      const preview = supplement.querySelector<HTMLButtonElement>('.lg-official-media-load')!;
      expect(preview.querySelector('img')?.alt).toContain('非即時');
      expect(supplement.querySelector('figure, iframe')).toBeNull();
      preview.click();
      expect(supplement.querySelector('iframe')?.title).toContain('官方影片');
    }
  });

  it('does not manufacture shortcuts for absent, invalid or unmatched stories and supports mobile focus styling', () => {
    const guide = getLocalGuide('11')!;
    const noMascot = renderLocalGuide(pref, { ...guide, items: guide.items.filter(item => item.category !== 'mascot') })!;
    const nav = document.createElement('nav');
    appendMascotStoryShortcuts(nav, noMascot);
    expect(nav.childElementCount).toBe(0);
    const rendered = createLocalGuide(pref)!;
    rendered.querySelector('article[data-mascot-story]')!.id = 'unrelated-target';
    appendMascotStoryShortcuts(nav, rendered);
    expect(nav.childElementCount).toBe(0);
    const css = readFileSync('src/local-guide.css', 'utf8');
    expect(css).toContain('.lg-mascot-shortcut:focus-visible');
    expect(css).toContain('white-space: normal; overflow-wrap: anywhere;');
  });
});
