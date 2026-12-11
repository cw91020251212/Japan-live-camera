// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const fixtures = vi.hoisted(() => {
  const base = (code: string, title: string, subject: string): any => ({
    code, title, category: 'mascot', subjects: [subject], mode: 'flickr', media: 'photo',
    imageUrl: 'https://live.staticflickr.com/1234/12345678901_abcdef_b.jpg',
    href: 'https://www.flickr.com/photos/fixture-author/12345678901/',
    sourcePage: 'https://www.flickr.com/photos/fixture-author/12345678901/',
    termsUrl: 'https://www.flickr.com/help/terms', publisher: '測試發布者', credit: '© 測試作者；僅用作測試',
    alt: `${subject}測試照片`, caption: `${subject}測試圖；不匯入正式資料`, width: 1024, height: 683,
    photoId: '12345678901', author: '測試作者', authorUrl: 'https://www.flickr.com/photos/fixture-author/',
    oembedUrl: 'https://www.flickr.com/services/oembed/?url=https%3A%2F%2Fwww.flickr.com%2Fphotos%2Ffixture-author%2F12345678901%2F&format=json',
    publishing: { imageHost: 'live.staticflickr.com', hrefHost: 'www.flickr.com', sourceHost: 'www.flickr.com', termsHost: 'www.flickr.com' },
    evidence: { permissionQuote: '測試用 publisher static embed instruction', identityQuote: `${subject}原發布頁標題`, checkedAt: '2026-12-10', reviewed: true },
  });
  const flickr = base('21', 'ミナモ：住在清流水面的妖精', 'ミナモ');
  const banner = base('25', 'うぉーたん：琵琶湖的水滴精靈', 'うぉーたん');
  // Use actual canonical title, overridden below by test data lookup if needed.
  Object.assign(banner, { mode: 'banner', media: 'illustration', imageUrl: '/mascot-banners/shiga-original.gif',
    originalImageUrl: 'https://www.pref.shiga.lg.jp/images/9916/1041884.gif', href: 'https://www.pref.shiga.lg.jp/', mandatoryHref: 'https://www.pref.shiga.lg.jp/',
    sourcePage: 'https://www.pref.shiga.lg.jp/ab00/9925.html', termsUrl: 'https://www.pref.shiga.lg.jp/ab00/9925.html', width: 200, height: 60,
    alt: 'うぉーたん官方連結橫幅', caption: '官方連結橫幅（原圖）',
    localAsset: { path: '/mascot-banners/shiga-original.gif', sha256: 'a'.repeat(64), unmodified: true },
    publishing: { imageHost: 'local', hrefHost: 'www.pref.shiga.lg.jp', sourceHost: 'www.pref.shiga.lg.jp', termsHost: 'www.pref.shiga.lg.jp' } });
  for (const key of ['photoId', 'author', 'authorUrl', 'oembedUrl']) delete banner[key];
  const cover = base('14', 'かながわキンタロウ：神奈川縣宣傳角色', 'かながわキンタロウ');
  Object.assign(cover, { mode: 'official-cover', media: 'video-cover', videoId: 'vuSk73SlCHc',
    imageUrl: 'https://i.ytimg.com/vi/vuSk73SlCHc/hqdefault.jpg', href: 'https://www.youtube.com/watch?v=vuSk73SlCHc',
    sourcePage: 'https://www.pref.kanagawa.jp/osirase/1197/kintaro/', termsUrl: 'https://www.youtube.com/t/terms',
    oembedUrl: 'https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DvuSk73SlCHc&format=json',
    alt: 'かながわキンタロウ官方影片封面', caption: '角色誕生官方影片封面', width: 480, height: 360,
    publishing: { imageHost: 'i.ytimg.com', hrefHost: 'www.youtube.com', sourceHost: 'www.pref.kanagawa.jp', termsHost: 'www.youtube.com' },
    evidence: { ...cover.evidence, permissionQuote: 'native oEmbed thumbnail_url；測試資料' } });
  for (const key of ['photoId', 'author', 'authorUrl']) delete cover[key];
  const saitama = base('11', 'コバトン與さいたまっち：埼玉的兩隻鳥', 'コバトン');
  for (const key of ['href', 'sourcePage', 'imageUrl', 'oembedUrl']) saitama[key] = saitama[key].replaceAll('12345678901', '22345678901');
  saitama.photoId = '22345678901';
  return { flickr, banner, cover, saitama };
});
vi.mock('../data/mascot-static-embeds.json?raw', async () => {
  const fs = await import('node:fs');
  const guides = JSON.parse(fs.readFileSync('data/local-guides.json', 'utf8'));
  for (const item of Object.values(fixtures)) item.title = guides[item.code].items.find((entry: any) => entry.category === 'mascot').title;
  const invalid = structuredClone(fixtures.flickr); invalid.imageUrl += '?unapproved=1';
  const wrongSubject = structuredClone(fixtures.flickr); wrongSubject.subjects = ['無關角色'];
  const html = structuredClone(fixtures.banner); html.imageUrl = html.originalImageUrl = 'https://www.pref.shiga.lg.jp/embed.html'; delete html.localAsset; html.publishing.imageHost = 'www.pref.shiga.lg.jp';
  const records = [...Object.values(fixtures), invalid, wrongSubject, html].map(item => {
    const copy = structuredClone(item); delete copy.evidence; return copy;
  });
  return { default: JSON.stringify(records) };
});
import { appendMascotStaticEmbed, getMascotStaticEmbeds, normalizeMascotStaticEmbeds } from '../src/mascot-static-embeds';
import { createLocalGuide, renderLocalGuide } from '../src/local-guide';
import { getLocalGuide } from '../src/local-guide-data';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';

function entry(item = fixtures.flickr): HTMLElement {
  const article = document.createElement('article'); article.className = 'lg-item';
  article.id = travelAnchor('guide', item.title); article.setAttribute('aria-label', item.title);
  const text = document.createElement('p'); text.className = 'lg-item-text'; text.textContent = '實際故事'; article.append(text);
  return article;
}
function publicFixture(item = fixtures.flickr): any {
  const copy = structuredClone(item); delete copy.evidence; return copy;
}
function mount(item = fixtures.flickr, input?: unknown): HTMLElement {
  const article = entry(item); appendMascotStaticEmbed(article, item.code, item.title, 'mascot', undefined, input ?? [publicFixture(item)]); return article;
}
afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

describe('exact reviewed mascot static embeds', () => {
  it('accepts only checked-in exact records with matching subjects and returns independent copies', () => {
    for (const item of [fixtures.flickr, fixtures.banner, fixtures.saitama]) {
      const publicRecord = publicFixture(item);
      expect(normalizeMascotStaticEmbeds([publicRecord])).toEqual([publicRecord]);
    }
    expect(normalizeMascotStaticEmbeds([publicFixture(), publicFixture()])).toHaveLength(1);
    const copy = getMascotStaticEmbeds('21')[0]; copy.subjects[0] = 'changed'; copy.publishing.imageHost = 'evil.test';
    expect(getMascotStaticEmbeds('21')[0]).toMatchObject({ title: fixtures.flickr.title, imageUrl: fixtures.flickr.imageUrl });
    expect(getMascotStaticEmbeds('21')[0]).not.toHaveProperty('evidence');
    expect(getMascotStaticEmbeds('48')).toEqual([]);
  });
  it('rejects tampered URL, hostname, mode, identity, metadata and dimensions', () => {
    const changes = [
      (x: any) => x.code = '20', (x: any) => x.title += '附近', (x: any) => x.category = 'people',
      (x: any) => x.imageUrl += '?foo=1', (x: any) => x.imageUrl = 'javascript:alert(1)',
      (x: any) => x.imageUrl = '//live.staticflickr.com/1234/12345678901_abcdef_b.jpg',
      (x: any) => x.imageUrl = 'https://live.staticflickr.com.evil.test/1234/12345678901_abcdef_b.jpg',
      (x: any) => x.imageUrl = x.imageUrl.replace('12345678901', '99999999999'),
      (x: any) => x.href = 'https://www.flickr.com/photos/fixture-author/',
      (x: any) => x.href += '?x=1', (x: any) => x.href = 'https://user:password@www.flickr.com/',
      (x: any) => x.mode = 'official-cover', (x: any) => x.media = 'video-cover',
      (x: any) => x.width = 0, (x: any) => x.height = 680, (x: any) => x.credit = '',
      (x: any) => x.subjects = ['無關角色'], (x: any) => x.publishing.imageHost = 'evil.test',
      (x: any) => x.html = '<iframe></iframe>', (x: any) => x.onclick = 'alert(1)',
      (x: any) => x.oembedUrl += '&format=xml', (x: any) => x.authorUrl = 'https://www.flickr.com/photos/other/',
    ];
    for (const change of changes) { const x = publicFixture(); change(x); expect(normalizeMascotStaticEmbeds([x])).toEqual([]); expect(mount(fixtures.flickr, [x]).querySelector('img')).toBeNull(); }
  });
  it('renders a visible linked static image after the exact story with dimensions, real Flickr backlink and visible author/credits', () => {
    const article = mount(); const figure = article.querySelector('figure')!; const image = figure.querySelector('img')!;
    expect(article.querySelector('.lg-item-text')!.nextElementSibling).toBe(figure);
    expect(image.getAttribute('src')).toBe(fixtures.flickr.imageUrl); expect(image.alt).toBe(fixtures.flickr.alt);
    expect(image.width).toBe(1024); expect(image.height).toBe(683); expect(image.closest('a')!.href).toBe(fixtures.flickr.href);
    expect(figure.querySelector('details, iframe, script')).toBeNull();
    expect(figure.textContent).toContain(fixtures.flickr.credit); expect(figure.textContent).toContain('作者：測試作者');
    expect(figure.querySelector<HTMLAnchorElement>('.lg-mascot-static-source a')!.href).toBe(fixtures.flickr.href);
    expect(figure.outerHTML).not.toContain(fixtures.flickr.evidence.permissionQuote);
    appendMascotStaticEmbed(article, '21', fixtures.flickr.title, 'mascot'); expect(article.querySelectorAll('img')).toHaveLength(1);
  });
  it('rejects wrong article identity/category and gives existing local ArticlePhoto priority, including a failed local figure', () => {
    for (const alteration of [(a: HTMLElement) => a.id = 'wrong', (a: HTMLElement) => a.setAttribute('aria-label', 'wrong')]) {
      const article = entry(); alteration(article); expect(appendMascotStaticEmbed(article, '21', fixtures.flickr.title, 'mascot')).toBe(false);
    }
    expect(appendMascotStaticEmbed(entry(), '21', fixtures.flickr.title, 'people')).toBe(false);
    const article = entry(); const local = document.createElement('figure'); local.className = 'pf-article-photo'; article.append(local);
    expect(appendMascotStaticEmbed(article, '21', fixtures.flickr.title, 'mascot')).toBe(false);
    const pref = PREFECTURES.find(p => p.code === '11')!; const guide = createLocalGuide(pref)!;
    const story = guide.querySelector('article[data-mascot-story]')!;
    expect(story.querySelectorAll('.pf-article-photo img')).toHaveLength(1); expect(story.querySelector('.lg-mascot-static-embed')).toBeNull();
  });
  it('keeps exact mandated banner destination and original GIF without upscaling, cropping or copied HTML', () => {
    const article = mount(fixtures.banner); const image = article.querySelector('img')!;
    expect(image.getAttribute('src')).toBe(import.meta.env.BASE_URL + 'mascot-banners/shiga-original.gif');
    expect(image.closest('a')!.href).toBe('https://www.pref.shiga.lg.jp/'); expect(image.closest('a')!.style.maxWidth).toBe('200px');
    expect(image.width).toBe(200); expect(image.height).toBe(60); expect(article.textContent).not.toContain('照片');
    const x = structuredClone(fixtures.banner); x.href = x.mandatoryHref = 'https://www.city.otsu.lg.jp/'; expect(normalizeMascotStaticEmbeds([x])).toEqual([]);
    x.href = fixtures.banner.href; x.mandatoryHref = fixtures.banner.href; x.localAsset.sha256 = 'b'.repeat(64); expect(normalizeMascotStaticEmbeds([x])).toEqual([]);
  });
  it('rejects reserved video covers even with matching native oEmbed; keeps older videos closed and optional', () => {
    expect(normalizeMascotStaticEmbeds([fixtures.cover])).toEqual([]);
    const article = mount(fixtures.cover); expect(article.querySelector('img, iframe, script')).toBeNull();
    for (const change of [(x: any) => x.videoId = 'AAAAAAAAAAA', (x: any) => x.media = 'photo', (x: any) => x.imageUrl = '/mascot-banners/video.jpg', (x: any) => x.href = 'https://www.youtube.com/playlist?list=test']) {
      const x = structuredClone(fixtures.cover); change(x); expect(normalizeMascotStaticEmbeds([x])).toEqual([]);
    }
    const guide = createLocalGuide(PREFECTURES.find(p => p.code === '14')!)!;
    const supplement = guide.querySelector<HTMLDetailsElement>('.lg-official-media-supplement')!;
    expect(supplement.open).toBe(false); expect(supplement.querySelector('iframe')).toBeNull();
    expect(supplement.querySelector('.lg-official-media-load img')).not.toBeNull();
    expect(supplement.querySelector('summary')!.textContent).toContain('非照片');
  });
  it('omits redundant official source shortcut while displayed, restores original fallback on failure, retains provenance without image box', () => {
    const guide = createLocalGuide(PREFECTURES.find(p => p.code === '21')!)!; const article = guide.querySelector('article[data-mascot-story]')!;
    expect(article.querySelector('.lg-mascot-image-fallback')).toBeNull();
    article.querySelector('.lg-mascot-static-embed img')!.dispatchEvent(new Event('error'));
    const figure = article.querySelector<HTMLElement>('.lg-mascot-static-embed')!;
    expect(figure.querySelector('img, .lg-mascot-static-link')).toBeNull(); expect(figure.dataset.media).toBeUndefined(); expect(figure.dataset.failed).toBe('true');
    expect(figure.textContent).toContain(fixtures.flickr.credit); expect(figure.textContent).toContain('Flickr 原發布頁');
    expect(article.querySelector('.lg-mascot-image-fallback')!.textContent).toContain('看官方角色圖片');
    expect(article.textContent).not.toContain(fixtures.flickr.caption);
  });
  it('keeps photo-less original fallback and skips static embeds for ambiguous rendered mascot stories', () => {
    const noImage = createLocalGuide(PREFECTURES.find(p => p.code === '22')!)!.querySelector('article[data-mascot-story]')!;
    expect(noImage.querySelector('.lg-mascot-static-embed')).toBeNull(); expect(noImage.textContent).toContain('看官方角色圖片');
    const pref = PREFECTURES.find(p => p.code === '21')!; const guide = getLocalGuide('21')!; const mascot = guide.items.find(item => item.category === 'mascot')!;
    const rendered = renderLocalGuide(pref, { ...guide, items: [...guide.items, { ...mascot, text: '同名另一正文' }] })!;
    expect(rendered.querySelector('.lg-mascot-static-embed')).toBeNull();
  });
  it('has phone-safe whole-image layout, native-size cap and keyboard focus indication', () => {
    const css = readFileSync('src/mascot-static-embeds.css', 'utf8');
    for (const rule of ['max-width: 100%', 'height: auto', 'object-fit: contain', 'overflow-wrap: anywhere', ':focus-visible', 'min-width: 0']) expect(css).toContain(rule);
    expect(css).not.toContain('object-fit: cover'); expect(css).not.toMatch(/overflow:\s*hidden|aspect-ratio/);
    const image = mount().querySelector('img')!; expect(image.closest('a')!.style.maxWidth).toBe(`${image.width}px`);
  });
});
