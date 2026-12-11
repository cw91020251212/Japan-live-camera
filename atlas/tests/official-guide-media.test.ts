// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { appendOfficialGuideMedia, isAllowedOfficialGuideMedia, OFFICIAL_GUIDE_MEDIA } from '../src/official-guide-media';
import { createLocalGuide, renderLocalGuide } from '../src/local-guide';
import { getLocalGuide } from '../src/local-guide-data';
import { PREFECTURES } from '../src/regions';

const media = OFFICIAL_GUIDE_MEDIA[0];
const pref = PREFECTURES.find(pref => pref.code === '21')!;
afterEach(() => document.body.replaceChildren());

describe('publisher-provided official guide media', () => {
  it('shows a static preview first and creates the credited player only after a click', () => {
    const guide = createLocalGuide(pref)!;
    document.body.append(guide);
    const article = guide.querySelector<HTMLElement>(`article[aria-label="${media.articleTitle}"]`)!;
    expect(guide.querySelectorAll('iframe')).toHaveLength(0);
    expect(article.closest('details')?.open).toBe(true);
    const load = article.querySelector<HTMLButtonElement>('.lg-official-media-load')!;
    const image = load.querySelector<HTMLImageElement>('img')!;
    expect(image.src).toBe(`https://i.ytimg.com/vi/${media.previewVideoId}/hqdefault.jpg`);
    expect(image.alt).toContain('非即時');
    expect(load.textContent).toContain('點擊封面載入播放');
    expect(load.querySelector('iframe')).toBeNull();
    expect(article.querySelector('.lg-official-media-caption')?.textContent).toBe(media.caption);
    expect(article.querySelector('.lg-official-media-credit')?.textContent).toContain(media.publisher);
    const fallback = article.querySelector<HTMLAnchorElement>('.lg-official-media-watch')!;
    expect(fallback.href).toBe(media.watchUrl);
    expect(fallback.target).toBe('_blank');
    expect(fallback.rel).toContain('noopener');
    expect(fallback.getAttribute('aria-label')).toContain(media.title);
    expect(fallback.getAttribute('aria-label')).toContain('官方影片');
    appendOfficialGuideMedia(article, '21', media.articleTitle, 'mascot');
    expect(article.querySelectorAll('iframe')).toHaveLength(0);

    load.click();
    const iframe = article.querySelector<HTMLIFrameElement>('iframe')!;
    expect(article.querySelectorAll('iframe')).toHaveLength(1);
    expect(iframe.src).toBe(media.embedUrl);
    expect(iframe.title).toContain(media.title);
    expect(iframe.title).toContain(media.publisher);
    expect(iframe.loading).toBe('lazy');
    expect(iframe.referrerPolicy).toBe('strict-origin-when-cross-origin');
    expect(iframe.allowFullscreen).toBe(true);
    expect(iframe.allow).not.toContain('autoplay');
    expect(iframe.src).not.toMatch(/autoplay|enablejsapi/);
    expect(article.querySelector('.lg-official-media-load')).toBeNull();
    appendOfficialGuideMedia(article, '21', media.articleTitle, 'mascot');
    expect(article.querySelectorAll('iframe')).toHaveLength(1);
  });

  it.each(OFFICIAL_GUIDE_MEDIA)('uses the reviewed cover and defers the allowlisted player for county $code', known => {
    const county = PREFECTURES.find(value => value.code === known.code)!;
    const guide = createLocalGuide(county)!;
    const article = guide.querySelector<HTMLElement>(`article[aria-label="${known.articleTitle}"]`)!;
    expect(article).not.toBeNull();
    expect(article.querySelector('iframe')).toBeNull();
    expect(article.querySelector<HTMLImageElement>('.lg-official-media-load img')?.src)
      .toBe(`https://i.ytimg.com/vi/${known.previewVideoId}/hqdefault.jpg`);
    expect(article.querySelector<HTMLAnchorElement>('.lg-official-media-watch')?.getAttribute('href')).toBe(known.watchUrl);
    expect(isAllowedOfficialGuideMedia(known)).toBe(true);
    expect(isAllowedOfficialGuideMedia({ ...known, embedUrl: known.embedUrl + '&autoplay=1' })).toBe(false);
    appendOfficialGuideMedia(article, known.code, known.articleTitle, known.category);
    expect(article.querySelectorAll('iframe')).toHaveLength(0);
    article.querySelector<HTMLButtonElement>('.lg-official-media-load')!.click();
    expect(article.querySelector<HTMLIFrameElement>('iframe')?.getAttribute('src')).toBe(known.embedUrl);
    expect(article.querySelectorAll('iframe')).toHaveLength(1);
  });

  it('requires the exact code, title and category; unlisted mascot sections never receive media', () => {
    for (const [code, title, category] of [
      ['43', media.articleTitle, 'mascot'], ['21', 'ミナモ', 'mascot'],
      ['21', media.articleTitle, 'people'], ['21', '其他吉祥物', 'mascot'],
    ]) {
      const article = document.createElement('article');
      appendOfficialGuideMedia(article, code, title, category);
      expect(article.querySelector('iframe, img, button')).toBeNull();
    }
    for (const county of PREFECTURES) {
      const expected = OFFICIAL_GUIDE_MEDIA.filter(known => known.code === county.code).length;
      expect(createLocalGuide(county)?.querySelectorAll('.lg-official-media-load').length ?? 0).toBe(expected);
    }
    const source = getLocalGuide('21')!;
    const items = source.items.map(item => ({ ...item }));
    items.find(item => item.category === 'mascot')!.title = '其他吉祥物';
    const rendered = renderLocalGuide(pref, { ...source, items });
    const renamedStory = rendered?.querySelector<HTMLElement>('article[data-mascot-story]');
    expect(renamedStory?.querySelector('.lg-official-media-supplement')).toBeNull();
  });

  it('rejects mismatched publisher, video title and URLs, including same ID on another origin', () => {
    expect(isAllowedOfficialGuideMedia(media)).toBe(true);
    for (const patch of [
      { publisher: 'Other publisher' }, { title: 'Other title' }, { code: '43' },
      { previewVideoId: 'Y4nxOYrr_bE' },
      { embedUrl: 'https://www.youtube-nocookie.com/embed/KMuzvseGBBE?feature=oembed' },
      { embedUrl: media.embedUrl + '&autoplay=1' },
      { embedUrl: 'https://www.youtube.com/embed/Y4nxOYrr_bE?feature=oembed' },
      { embedUrl: 'https://www.youtube.com.evil.example/embed/KMuzvseGBBE?feature=oembed' },
      { watchUrl: 'https://www.youtube.com/watch?v=Y4nxOYrr_bE' },
    ]) expect(isAllowedOfficialGuideMedia({ ...media, ...patch })).toBe(false);
  });

  it('keeps video frames responsive and visibly prompts before remote playback', () => {
    const css = readFileSync('src/official-guide-media.css', 'utf8');
    expect(css).toContain('aspect-ratio: 16 / 9');
    expect(css).toContain('width: 100%');
    expect(css).toContain('min-height:48px');
    expect(css).toContain('.lg-official-media-load');
    const code = readFileSync('src/official-guide-media.ts', 'utf8');
    expect(code).toContain('createStaticYoutubeThumbnail');
    expect(code).toContain("player.src = media.embedUrl");
    expect(code).toContain("previewButton.addEventListener('click'");
  });
});
