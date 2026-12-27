// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { getExtraPhotos } from '../src/extra-photos';
import { getGuideHeroTitle } from '../src/guide-hero-links';
import { getLocalGuide } from '../src/local-guide-data';
import sightPhotos from '../data/sight-photos.json';
import articlePhotos from '../data/article-photos.json';
import { OFFICIAL_GUIDE_MEDIA } from '../src/official-guide-media';
import { getHistoryArticles } from '../src/history-articles';
import { getMascotStaticEmbeds } from '../src/mascot-static-embeds';
import { getEditorialQuotations } from '../src/editorial-quotations';
import { travelAnchor } from '../src/travel-anchor';

vi.mock('../data/mascot-static-embeds.json?raw', async () => {
  const fs = await import('node:fs');
  const rows = JSON.parse(fs.readFileSync('data/mascot-static-embeds.json', 'utf8')).map((row: any) => {
    const copy = structuredClone(row); delete copy.evidence; return copy;
  });
  return { default: JSON.stringify(rows) };
});

const css = readFileSync(`${process.cwd()}/src/place-edition.css`, 'utf8');
const pageCss = readFileSync(`${process.cwd()}/src/prefecture-page.css`, 'utf8');
const guideCss = readFileSync(`${process.cwd()}/src/local-guide.css`, 'utf8');
const renderer = readFileSync(`${process.cwd()}/src/prefecture-page.ts`, 'utf8');
afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('data-reading-size');
});

describe('prefecture reading edition content and semantics', () => {
  it('stores a verified YouTube video card for every one of the 424 additional guide sights', () => {
    const videos = PREFECTURES.flatMap(pref => getLocalGuide(pref.code)!.items
      .filter(item => item.video)
      .map(item => ({ code: pref.code, item, video: item.video! })));
    expect(videos).toHaveLength(424);
    expect(new Set(videos.map(({ code, item }) => `${code}:${item.title}`)).size).toBe(424);
    expect(new Set(videos.map(({ video }) => video.videoId)).size).toBe(424);
    for (const { video } of videos) {
      expect(video.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(video.title.trim()).not.toBe('');
    }
  });

  it.each(PREFECTURES)('$code $zh keeps its full guide, all photos and one scoped LIVE CAM in normal and XL modes', pref => {
    const root = document.createElement('main');
    document.body.append(root);
    const profile = getPrefectureProfile(pref.code);
    const extraPhotos = getExtraPhotos(pref.code);
    const guide = getLocalGuide(pref.code)!;
    for (const readingSize of ['normal', 'xl']) {
      document.documentElement.dataset.readingSize = readingSize;
      window.history.replaceState({}, '', `/places/${pref.code}?area=kanto&find=%E6%9D%B1%E4%BA%AC`);
      mountPrefecture(root, { cameras: [], doors: [] }, pref);
      const page = root.querySelector('.pf-page')!;
      expect(page.getAttribute('aria-labelledby')).toBe('pf-title');
      expect(page.querySelector('h1')?.textContent).toBe(pref.zh);
      expect(page.querySelectorAll('.pf-local-guide')).toHaveLength(1);
      if (pref.code === '01') {
        expect(page.querySelector('#lg-highlights-title')?.textContent).toBe('北海道分區遊');
        expect(Array.from(page.querySelectorAll('.lg-category-label'), el => el.textContent?.slice(0, 2)))
          .toEqual(['道央', '道南', '道北', '道東']);
      } else expect(page.querySelectorAll('.lg-highlight-list .lg-item')).toHaveLength(3);
      const mergedHiroshimaItem = pref.code === '34'
        ? guide.items.find(item => item.title === '大久野島戰爭遺跡')
        : undefined;
      expect(page.querySelectorAll('.lg-item')).toHaveLength(guide.items.length - Number(Boolean(mergedHiroshimaItem)));
      if (mergedHiroshimaItem) {
        const mergedCoreCard = Array.from(page.querySelectorAll<HTMLElement>('.pf-hiroshima-history-item'))
          .find(item => item.querySelector('.pf-hiroshima-history-link')?.textContent?.includes('大久野島'));
        expect(mergedCoreCard).toBeDefined();
        expect(mergedCoreCard?.querySelector('.pf-hiroshima-history-photo img')?.getAttribute('src')).toBe('/photos/extra-34-okunoshima.webp');
        expect(mergedCoreCard?.querySelector('.pf-hiroshima-history-description')?.textContent).toContain('毒氣');
        expect(Array.from(mergedCoreCard?.querySelectorAll<HTMLAnchorElement>('.pf-hiroshima-history-sources a') ?? [], link => link.href))
          .toContain(mergedHiroshimaItem.url);
        expect(page.querySelector('.lg-item[aria-label="大久野島戰爭遺跡"]')).toBeNull();
      }
      expect(page.querySelector('#lg-facts-title')?.textContent).toBe('地方小檔案');
      expect(page.querySelector('.lg-facts dl dt')?.textContent).toBe('日文讀音');
      expect(page.querySelector('.lg-facts [lang="ja"]')?.textContent).toContain(guide.reading);
      expect(page.querySelector('.lg-facts .pronunciation-button')).not.toBeNull();
      expect(page.querySelector('.lg-measurement')?.textContent).toContain(guide.population.asOf);
      expect(page.querySelector('.lg-arrival-text')?.textContent).toBe(guide.access.text);

      const expectedPhotos = [...new Set([
        ...(profile.photo ? [profile.photo.url] : []), ...extraPhotos.map(photo => photo.url),
      ])];
      // The complete original library is present once, whether in articles, hero or gallery.
      const originals = Array.from(page.querySelectorAll('img')).filter(image => !image.closest('.pf-sight-photo, .pf-article-photo, .pf-sight-video, .lg-mascot-static-embed, .lg-design-quotation, .lg-official-media'));
      expect(originals.map(image => image.getAttribute('src')).sort()).toEqual(expectedPhotos.sort());
      const countyVideos = OFFICIAL_GUIDE_MEDIA.filter(media => media.code === pref.code);
      expect(Array.from(page.querySelectorAll<HTMLImageElement>('.lg-official-media-load img'), image => image.getAttribute('src')).sort())
        .toEqual(countyVideos.map(media => `https://i.ytimg.com/vi/${media.previewVideoId}/hqdefault.jpg`).sort());
      const quotations = getEditorialQuotations(pref.code);
      expect(page.querySelectorAll('.lg-design-quotation img')).toHaveLength(quotations.length);
      for (const q of quotations) {
        const story = page.querySelector(`#${travelAnchor('guide', q.title)}`)!;
        const block = story.querySelector(`section[data-editorial-quotation="${pref.code}"]`)!;
        const image = block.querySelector('figure.lg-design-quotation img')!;
        expect(image.getAttribute('src') === q.dataUri).toBe(true);
        expect(image.getAttribute('alt')).toBe(q.alt);
        expect(block.querySelectorAll('.lg-design-analysis').length).toBe(q.paragraphs.length);
        expect(Array.from(block.querySelectorAll('figcaption a')).some(a => a.getAttribute('href') === q.sourcePage)).toBe(true);
      }
      const history = getHistoryArticles().filter(record => record.code === pref.code);
      const overriddenSightTitles = new Set(sightPhotos.filter(photo => photo.code === pref.code && photo.photo).map(photo => photo.sightName));
      const expectedArticles = [
        ...articlePhotos.filter(photo => photo.code === pref.code && photo.title !== mergedHiroshimaItem?.title
          && !(photo.kind === 'sight' && overriddenSightTitles.has(photo.title))),
        ...history.flatMap(record => (record.photos ?? []).map(photo => photo.article)),
      ];
      const staticEmbeds = getMascotStaticEmbeds(pref.code).filter(embed => !expectedArticles.some(article => article.kind === 'guide' && article.title === embed.title));
      expect(Array.from(page.querySelectorAll('.lg-mascot-static-embed img'), image => image.getAttribute('src')).sort())
        .toEqual(staticEmbeds.map(embed => embed.imageUrl.startsWith('/') ? import.meta.env.BASE_URL + embed.imageUrl.slice(1) : embed.imageUrl).sort());
      for (const embed of staticEmbeds) {
        const entry = page.querySelector(`#${travelAnchor('guide', embed.title)}`)!;
        expect(entry.getAttribute('aria-label')).toBe(embed.title);
        expect(entry.querySelector('.lg-mascot-static-link')?.getAttribute('href')).toBe(embed.href);
        expect(entry.querySelector('.lg-mascot-static-image')?.getAttribute('alt')).toBe(embed.alt);
      }
      expect(Array.from(page.querySelectorAll('.pf-article-photo img'), image => image.getAttribute('src')).sort())
        .toEqual(expectedArticles.map(article => article.photo.url).sort());
      const inlineSightCount = sightPhotos.filter(photo => photo.code === pref.code && photo.photo).length;
      expect(page.querySelectorAll('.pf-sight-photo-link')).toHaveLength(sightPhotos.filter(photo => photo.code === pref.code && !photo.photo).length);
      expect(page.querySelectorAll('.pf-sight-photo:not(.pf-article-photo) img')).toHaveLength(inlineSightCount);
      expect(page.querySelectorAll('.pf-sight-photo.pf-article-photo img')).toHaveLength(articlePhotos.filter(article => article.code === pref.code
        && article.kind === 'sight' && !overriddenSightTitles.has(article.title)).length);
      const officialYoutubePosterCount = page.querySelectorAll('.lg-official-media-load img').length;
      const youtubeVideoPosterCount = page.querySelectorAll('.pf-sight-video-thumbnail').length;
      const guideVideoItems = guide.items.filter(item => item.video);
      const guideVideoCards = Array.from(page.querySelectorAll<HTMLAnchorElement>('.pf-local-guide .pf-sight-video, .pf-hiroshima-history .pf-sight-video'));
      expect(guideVideoCards).toHaveLength(guideVideoItems.length);
      for (const item of guideVideoItems) {
        const card = item === mergedHiroshimaItem
          ? page.querySelector<HTMLAnchorElement>('.pf-hiroshima-history .pf-sight-video')
          : Array.from(page.querySelectorAll<HTMLElement>('.lg-item')).find(entry => entry.getAttribute('aria-label') === item.title)
            ?.querySelector<HTMLAnchorElement>('.pf-sight-video');
        expect(card?.getAttribute('href')).toBe(`https://www.youtube.com/watch?v=${item.video!.videoId}`);
        expect(card?.querySelector('img')?.getAttribute('src')).toBe(`https://i.ytimg.com/vi/${item.video!.videoId}/hqdefault.jpg`);
        expect(card?.querySelector('.pf-sight-video-title')?.textContent).toBe(item.video!.title);
        expect(card?.querySelector('.pf-sight-video-context')?.textContent).toBe(`相關景點：${item.title}`);
      }
      expect(page.querySelectorAll('img')).toHaveLength(expectedPhotos.length + inlineSightCount + expectedArticles.length + staticEmbeds.length + quotations.length + officialYoutubePosterCount + youtubeVideoPosterCount);
      expect(page.querySelector('.pf-hero .pf-article-photo, .pf-extra-gallery .pf-article-photo')).toBeNull();
      const hero = page.querySelector('.pf-hero')!;
      const lead = profile.photo ? undefined : extraPhotos[0];
      const boundLead = lead && guide.items.some(item => item.title === lead.guideTitle);
      const boundHero = getGuideHeroTitle(pref.code, profile.photo);
      expect(Boolean(hero.querySelector('figure'))).toBe(Boolean((profile.photo && !boundHero) || (lead && !boundLead)));
      expect(Array.from(page.children).indexOf(hero)).toBeLessThan(Array.from(page.children).indexOf(page.querySelector('.pf-local-guide')!));
      page.querySelectorAll('figure').forEach(figure => {
        const image = figure.querySelector('img')!;
        expect((image.parentElement?.matches('a') ? image.parentElement : image).nextElementSibling?.tagName).toBe('FIGCAPTION');
        expect(figure.querySelector('figcaption')?.textContent?.trim()).toBeTruthy();
        const article = figure.closest('.lg-item');
        if (figure.matches('.pf-article-photo')) {
          const expected = expectedArticles.find(item => figure.getAttribute('data-article-photo') === `${item.code}:${item.kind}:${item.title}`)!;
          expect(expected).toBeDefined();
          expect(figure.closest(expected.kind === 'guide' ? '.lg-item' : '.pf-sight')?.getAttribute('aria-label')).toBe(expected.title);
          if (article) {
            const item = guide.items.find(item => item.title === expected.title)!;
            if (['people', 'athlete'].includes(item.category)) {
              expect(expected.context).toBeDefined();
              expect([item.url, item.extraSource?.url]).toContain(expected.context!.sourceUrl);
              expect(expected.photo.caption).toContain(expected.context!.place);
              expect(expected.photo.alt).toContain(expected.context!.place);
              expect(expected.photo).not.toHaveProperty('role');
            } else expect(expected).not.toHaveProperty('context');
            const previous = figure.previousElementSibling!;
            if (figure.hasAttribute('data-history-photo')) {
              const record = history.find(record => record.key === figure.getAttribute('data-history-photo'))!;
              expect(record).toBeDefined();
              expect(figure.closest('[data-history-key]')?.getAttribute('data-history-key')).toBe(record.key);
              expect(record.title).toBe(article.getAttribute('aria-label'));
              expect(record.photos?.some(photo => photo.article.photo.url === expected.photo.url)).toBe(true);
            } else if (previous.matches('.lg-inline-photos')) {
              expect(previous.previousElementSibling).toBe(article.querySelector('.lg-item-text'));
              expect(previous.querySelector('a.lg-portrait-source, figure')).not.toBeNull();
            } else expect(previous).toBe(article.querySelector('.lg-item-text'));
          } else if (figure.hasAttribute('data-history-photo')) {
            const record = history.find(record => record.key === figure.getAttribute('data-history-photo'))!;
            expect(record.kind).toBe('sight');
            expect(figure.closest('[data-history-key]')?.getAttribute('data-history-key')).toBe(record.key);
            expect(record.photos?.some(photo => photo.article.photo.url === expected.photo.url)).toBe(true);
          } else expect(figure.previousElementSibling?.className).toBe('pf-sight-description');
        } else if (figure.matches('.lg-mascot-static-embed')) {
          expect(staticEmbeds.some(embed => embed.title === article?.getAttribute('aria-label'))).toBe(true);
          expect(figure.closest('.pf-hero, .pf-extra-gallery')).toBeNull();
        } else if (figure.matches('.lg-design-quotation')) {
          expect(quotations.some(q => q.title === article?.getAttribute('aria-label'))).toBe(true);
          expect(figure.previousElementSibling?.classList.contains('lg-design-analysis')).toBe(true);
          expect(figure.closest('.pf-hero, .pf-extra-gallery')).toBeNull();
        } else if (figure.getAttribute('data-history-photo') === 'fuji' && pref.code === '19') {
          const summit = getHistoryArticles().find(record => record.key === 'fuji')!;
          const gateway = summit.related!.find(item => item.code === '19' && item.title === '精進湖子抱富士')!;
          expect(summit.code).toBe('22');
          expect(article?.id).toBe(travelAnchor(gateway.kind, gateway.title));
          expect(article?.querySelector('[data-history-gateway="fuji"] .history-canonical-link')?.getAttribute('href')).toBe(`/places/22/#${travelAnchor(summit.kind, summit.title)}`);
          expect(article?.querySelector('[data-history-key]')).toBeNull();
          expect(image.getAttribute('src')).toBe('/photos/extra-19-b6afaf05f7e9.webp');
          expect(page.querySelectorAll('img[src="/photos/extra-19-b6afaf05f7e9.webp"]')).toHaveLength(1);
          expect(figure.querySelector('figcaption')?.id).toMatch(/^travel-photo-/);
          expect(figure.closest('.pf-hero, .pf-extra-gallery')).toBeNull();
        } else if (figure.hasAttribute('data-history-photo')) {
          const record = history.find(record => record.key === figure.getAttribute('data-history-photo'))!;
          expect(record).toBeDefined(); expect(record.kind).toBe('guide');
          expect(record.existingPhotoUrls).toContain(image.getAttribute('src'));
          expect(article?.getAttribute('aria-label')).toBe(record.title);
          expect(figure.closest('[data-history-key]')?.getAttribute('data-history-key')).toBe(record.key);
          expect(figure.closest('.pf-hero, .pf-extra-gallery')).toBeNull();
          for (let ancestor = figure.parentElement; ancestor; ancestor = ancestor.parentElement) {
            if (ancestor.tagName === 'DETAILS') expect((ancestor as HTMLDetailsElement).open).toBe(true);
          }
        } else if (article) {
          const item = guide.items.find(item => item.title === article.getAttribute('aria-label'))!;
          expect(item).toBeDefined();
          expect(figure.classList.contains('lg-inline-photo')).toBe(true);
          expect(article.querySelectorAll('.lg-item-text').length).toBeGreaterThanOrEqual(1);
          expect(article.querySelectorAll('figure')).toHaveLength(new Set([
            ...extraPhotos.filter(photo => photo.guideTitle === item.title).map(photo => photo.url),
            ...(getGuideHeroTitle(pref.code, profile.photo) === item.title ? [profile.photo!.url] : []),
            ...expectedArticles.filter(photo => photo.kind === 'guide' && photo.title === item.title).map(photo => photo.photo.url),
          ]).size);
          const highlighted = guide.areas?.length ? item.area === 'statewide' : guide.items.indexOf(item) < 3;
          if (highlighted) {
            expect(article.closest('details, [hidden]')).toBeNull();
            expect(article.closest(guide.areas?.length ? '.lg-highlights' : '.lg-highlight-list')).not.toBeNull();
          } else expect(article.closest('details.lg-category')).not.toBeNull();
          expect(figure.closest('.pf-extra-gallery, .pf-hero')).toBeNull();
        } else expect(figure.closest('details, [hidden]')).toBeNull();
      });
      const maps = page.querySelectorAll<HTMLAnchorElement>('a[href^="/map/"]');
      expect(maps).toHaveLength(1);
      expect(maps[0].textContent).toBe('LIVE CAM · 鏡頭 0');
      expect(maps[0].getAttribute('href')).toBe(`/map/${pref.regionId}?pref=${pref.code}&area=kanto&find=%E6%9D%B1%E4%BA%AC`);
      maps[0].focus();
      expect(document.activeElement).toBe(maps[0]);
      expect(page.querySelector<HTMLAnchorElement>('.pf-location-link')?.getAttribute('href')).toBe(`/prefecture-map?pref=${pref.code}&area=kanto&find=%E6%9D%B1%E4%BA%AC`);
      expect(page.querySelector('video, canvas, iframe:not(.lg-official-media-player)')).toBeNull();
      const officialMedia = OFFICIAL_GUIDE_MEDIA.filter(media => media.code === pref.code);
      expect(page.querySelectorAll('.lg-official-media-player')).toHaveLength(0);
      for (const media of officialMedia) {
        const item = page.querySelector<HTMLElement>(`.lg-item[aria-label="${media.articleTitle}"]`)!;
        const poster = item.querySelector<HTMLImageElement>('.lg-official-media-load img');
        expect(item.getAttribute('aria-label')).toBe(media.articleTitle);
        expect(poster?.getAttribute('src')).toBe(`https://i.ytimg.com/vi/${media.previewVideoId}/hqdefault.jpg`);
        expect(item.querySelector('iframe')).toBeNull();
      }
      page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]').forEach(link => {
        expect(link.rel).toContain('noopener');
        if (link.closest('.pf-article-rights, .pf-article-character-credit')) {
          expect(link.textContent?.trim()).toBeTruthy();
          expect(['使用條款', '角色使用條款']).toContain(link.textContent);
        } else if (link.matches('.history-citation')) {
          expect(history.some(record => record.sources.some(source => new URL(source.url).href === link.href && source.sourceLabel === link.textContent))).toBe(true);
        } else expect(link.getAttribute('aria-label')).toBeTruthy();
      });
      const category = page.querySelector<HTMLDetailsElement>('.lg-category');
      if (category) {
        const summary = category.querySelector('summary')!;
        expect(category.open).toBe(true);
        expect(summary.textContent).toContain('收合');
        expect(page.querySelector('[role="status"]')?.textContent).toBe('');
        category.open = false; category.dispatchEvent(new Event('toggle'));
        expect(summary.textContent).toContain('展開');
        expect(page.querySelector(`#${summary.getAttribute('aria-controls')}`)).toBe(category.querySelector('.lg-category-items'));
        category.open = true;
        category.dispatchEvent(new Event('toggle'));
        expect(summary.textContent).toContain('收合');
        expect(page.querySelector('[role="status"]')?.textContent).toContain('已展開');
        category.open = false;
        category.dispatchEvent(new Event('toggle'));
        expect(summary.textContent).toContain('展開');
      }
    }
  });
});

describe('scoped edition CSS contract (not browser layout measurements)', () => {
  it('loads last and scopes every presentation rule to the locality article', () => {
    expect(renderer.indexOf("import './place-edition.css'")).toBeGreaterThan(renderer.indexOf("import './prefecture-page.css'"));
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    function inspect(rules: CSSRuleList): void {
      for (const rule of Array.from(rules)) {
        if ('selectorText' in rule) expect((rule as CSSStyleRule).selectorText).toContain('.pf-page');
        if ('cssRules' in rule) inspect((rule as CSSMediaRule).cssRules);
      }
    }
    expect(style.sheet?.cssRules.length).toBeGreaterThan(30);
    inspect(style.sheet!.cssRules);
    style.remove();
    expect(css).not.toMatch(/url\(|@import|@font-face|animation:|transition:|position:\s*(absolute|fixed|sticky)|overflow:\s*hidden|line-clamp/);
    expect(css).not.toMatch(/\.site-header|\.site-foot|\.home-main|\.leaflet|\.atlas-/);
  });

  it('distinguishes facts, highlights and captions without cards or tiny secondary text', () => {
    expect(css).toMatch(/--pf-paper:\s*#f7f3ea/);
    expect(css).toMatch(/--pf-ink:\s*#25364a/);
    expect(css).toMatch(/\.pf-page \.pf-local-guide > section\s*\{[^}]*background: transparent/);
    expect(css).toMatch(/\.pf-page \.lg-title\s*\{[^}]*border-left: 3px solid var\(--pf-rust\)/);
    expect(css).toMatch(/\.pf-page \.pf-photo-credit\s*\{[^}]*border-top: 1px solid/);
    expect(css).toMatch(/\.pf-page \.lg-fact-value > \.lg-source\s*\{[^}]*display: flex/);
    const sizes = Array.from(css.matchAll(/font-size:\s*(\.[\d]+|[\d.]+)rem/g), match => Number(match[1]));
    expect(sizes.length).toBeGreaterThan(10);
    expect(sizes.every(size => size >= .9)).toBe(true);
  });

  it('retains 320px and enlarged reading flow, photo-first rows and uncropped extra photos', () => {
    expect(css).toContain('@media (max-width: 760px)');
    expect(css).toContain('@media (max-width: 380px)');
    expect(css).toContain("html[data-reading-size='xl'] .pf-page .lg-fact");
    expect(css).toMatch(/@media \(max-width: 1020px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
    expect(css).not.toMatch(/(?:^|[;{])\s*(?:max-height|height|grid-row|order|object-fit|aspect-ratio)\s*:/m);
    expect(css).not.toMatch(/white-space:\s*nowrap/);
    expect(pageCss).toMatch(/\.pf-page \.pf-photo\s*\{[^}]*grid-row:\s*3/);
    expect(pageCss).toMatch(/\.pf-page \.pf-intro\s*\{[^}]*grid-row:\s*4/);
    expect(pageCss).toMatch(/\.pf-page \.pf-extra-image\s*\{[^}]*height: auto;[^}]*object-fit: contain/);
    expect(pageCss).toMatch(/\.pf-page :is\(a, button\)\s*\{[^}]*overflow-wrap: anywhere/);
    expect(pageCss).toContain('min-height: 44px');
    expect(guideCss).toContain('min-height: 48px');
    expect(guideCss).toContain('.lg-summary:focus-visible');
  });
});
