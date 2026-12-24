// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { createExtraPhoto, normalizeExtraPhotos, type ExtraPhoto } from '../src/extra-photos';
import type { ArticlePhoto } from '../src/article-photos';
import { PREFECTURES } from '../src/regions';
import mountainPhotos from '../src/mountain-photos.json';
import mountainEnrichment from '../src/mountain-enrichment.json';
import { JAPAN_100_MOUNTAINS } from '../src/mountain-data';

const articlePhotos = JSON.parse(readFileSync('data/article-photos.json', 'utf8')) as ArticlePhoto[];

const photo: ExtraPhoto = {
  code: '21', url: '/photos/extra-21-portrait.webp', caption: '岐阜出身の選手・大会での姿',
  alt: '大会での人物肖像', role: 'portrait', guideTitle: '人物',
  author: 'Original Photographer / 指定署名', originalTitle: 'Original full filename at the games.jpg',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Original_at_the_games.jpg',
  license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attributionNote: '保留全幅；縮小並轉為 WebP，未裁切。', width: 800, height: 1200,
};
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: () => ({}) }));
vi.mock('../src/extra-photos', async importOriginal => ({
  ...await importOriginal<typeof import('../src/extra-photos')>(),
  getExtraPhotos: (code: string) => code === '21' ? [{ ...photo }] : [],
}));
vi.mock('../src/reading-size', () => ({ bindReadingSize: vi.fn() }));
const html = readFileSync('photo-credits.html', 'utf8');
let listeners: Array<[string, EventListenerOrEventListenerObject]>;

// Native closed details expose only their summary. jsdom has no layout engine.
function readingText(root: Element): string {
  const copy = root.cloneNode(true) as Element;
  for (const details of Array.from(copy.querySelectorAll('details:not([open])'))) {
    const summary = details.querySelector('summary');
    details.replaceChildren(...(summary ? [summary] : []));
  }
  return copy.textContent ?? '';
}

function expectExactDirectory(list: Element): void {
  const rows = Array.from(list.children);
  expect(rows).toHaveLength(1 + articlePhotos.length);
  const expected = PREFECTURES.flatMap(pref => [
    ...(pref.code === photo.code ? [{ place: pref.zh, title: photo.caption, photo, rights: undefined }] : []),
    ...articlePhotos.filter(article => article.code === pref.code)
      .map(article => ({ place: pref.zh, title: `${article.title}：${article.photo.caption}`, photo: article.photo, rights: article.rights })),
  ]);
  for (const [index, record] of expected.entries()) {
    const row = rows[index];
    const p = record.photo;
    expect(row.tagName).toBe('LI');
    expect(row.querySelector('strong')?.textContent).toBe(record.place);
    expect(row.textContent).toContain(` — ${record.title}，`);
    const links = Array.from(row.querySelectorAll('a'));
    expect(links.filter(link => link.getAttribute('href') === p.sourceUrl && link.textContent === p.author)).toHaveLength(1);
    expect(links.filter(link => link.getAttribute('href') === p.licenseUrl && link.textContent === p.license)).toHaveLength(1);
    if (p.originalTitle) expect(row.textContent).toContain(`原作：${p.originalTitle}`);
    if (p.attributionNote) expect(row.textContent).toContain(p.attributionNote);
    if (p.license.startsWith('CC BY-SA')) expect(row.textContent).toContain('依相同條款分享');
    if (record.rights) {
      const rights = record.rights;
      expect(Array.from(row.querySelectorAll('a')).find(link => link.textContent === '使用條款')?.getAttribute('href')).toBe(rights.termsUrl);
      if (rights.creditLine) expect(row.textContent).toContain(rights.creditLine);
      if (rights.characterCredit) expect(row.textContent).toContain(rights.characterCredit);
      if (rights.characterRightsUrl) expect(row.querySelector(`a[href="${rights.characterRightsUrl}"]`)).not.toBeNull();
      if ((rights as any).evidence) expect(row.textContent).not.toContain((rights as any).evidence);
    }
    row.querySelectorAll<HTMLAnchorElement>('a').forEach(link => {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    });
  }
}

function expectMountainDirectory(list: Element): void {
  type CreditPhoto = { caption: string; author: string; originalTitle?: string; sourceUrl: string; license: string; licenseUrl?: string; modification?: string };
  const photos = mountainPhotos as Record<string, CreditPhoto>;
  const extras = mountainEnrichment as Record<string, { photos: CreditPhoto[] }>;
  const expected = JAPAN_100_MOUNTAINS.flatMap(mountain => [
    ...(photos[mountain.id] ? [{ mountain, label: mountain.name, photo: photos[mountain.id] }] : []),
    ...(extras[mountain.id]?.photos || []).map((photo, index) => ({ mountain, label: `${mountain.name}（補充相片 ${index + 1}）`, photo })),
  ]);
  const rows = Array.from(list.children);
  expect(rows).toHaveLength(expected.length);
  for (const [index, record] of expected.entries()) {
    const row = rows[index];
    const photo = record.photo;
    const links = Array.from(row.querySelectorAll('a'));
    expect(row.tagName).toBe('LI');
    expect(row.querySelector('strong')?.textContent).toBe(record.label);
    expect(row.textContent).toContain(` — ${photo.caption}`);
    expect(links.filter(link => link.getAttribute('href') === photo.sourceUrl && link.textContent === photo.author)).toHaveLength(1);
    if (photo.originalTitle) expect(links.filter(link => link.getAttribute('href') === photo.sourceUrl && link.textContent === photo.originalTitle)).toHaveLength(1);
    if (photo.licenseUrl) expect(links.filter(link => link.getAttribute('href') === photo.licenseUrl && link.textContent === photo.license)).toHaveLength(1);
    else expect(row.textContent).toContain(photo.license);
    if (photo.modification) expect(row.textContent).toContain(photo.modification);
    if (photo.license.startsWith('CC BY-SA')) expect(row.textContent).toContain(`依 ${photo.license} 分享`);
    links.forEach(link => {
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
    });
  }
}

beforeEach(() => {
  vi.resetModules();
  listeners = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
    listeners.push([type, listener]);
    add(type, listener, options);
  });
  window.history.replaceState({}, '', '/photo-credits.html');
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
});
afterEach(() => {
  for (const [type, listener] of listeners) window.removeEventListener(type, listener);
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('quiet photography captions and accessible credits', () => {
  it('keeps exact authors, filenames, license and changes out of default county and inline captions', () => {
    const input = { ...photo };
    const figure = createExtraPhoto(input);
    figure.classList.add('lg-inline-photo'); // The inline renderer uses the same card.
    const caption = figure.querySelector('figcaption')!;
    const credits = caption.querySelector<HTMLDetailsElement>('details')!;
    expect(readingText(caption)).toBe(`${photo.caption}攝影出處`);
    expect(readingText(caption)).not.toMatch(/WebP|未裁切|\.jpg|CC BY|指定署名/);
    expect(credits.open).toBe(false);
    expect(credits.querySelector('summary')?.textContent).toBe('攝影出處');
    credits.open = true;
    for (const exact of [photo.author, photo.originalTitle!, photo.license, photo.attributionNote!]) {
      expect(readingText(caption)).toContain(exact);
    }
    expect(readingText(caption)).toContain('依相同條款分享');
    expect(credits.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(photo.sourceUrl);
    expect(credits.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(photo.licenseUrl);
    expect(input).toEqual(photo);
  });

  it('preserves the specified photographer and crop credit on Miyu Maeda’s portrait', () => {
    const records = normalizeExtraPhotos(JSON.parse(readFileSync('data/extra-photos.json', 'utf8')));
    const portrait = records.find(record => record.code === '37' && record.caption.startsWith('前田美優') && record.role === 'portrait')!;
    expect(portrait.author).toContain('XIAOYU TANG (Flickr: Crew of China Sports)');
    expect(portrait.author).toContain('cropped from Mixed doubles ATTC2017.jpg');
    const figure = createExtraPhoto(portrait);
    expect(readingText(figure.querySelector('figcaption')!)).toBe(`${portrait.caption}攝影出處`);
    expect(figure.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${portrait.author}`);
    expect(figure.querySelector('.pf-extra-attribution-note')?.textContent).toBe(portrait.attributionNote);
    expect(figure.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(portrait.licenseUrl);
    expect(figure.querySelector('.pf-extra-share-alike')?.textContent).toContain(portrait.license);
  });

  it('removes generic technical/legal boilerplate without dropping static original credits', () => {
    const main = document.querySelector('main')!;
    expect(readingText(main)).not.toMatch(/WebP|轉檔|非即時畫面|不是 CC0/);
    expect(readingText(main)).toContain('縮圖');
    expect(main.querySelector('#credit-prefectures')?.hasAttribute('open')).toBe(false);
    expect(main.querySelector('a[href="https://creativecommons.org/licenses/by-sa/4.0/"]')).not.toBeNull();
    expect(main.textContent).toContain('Basile Morin');
    expect(main.textContent).toContain('轉換後照片仍依 CC BY-SA 4.0 提供');
  });

  it('loads exact per-photo credit records only when the native county directory opens', async () => {
    await import('../src/photo-credits');
    const details = document.querySelector<HTMLDetailsElement>('#credit-prefectures')!;
    const list = document.querySelector('#prefecture-photo-credits')!;
    expect(details.open).toBe(false);
    expect(list.children).toHaveLength(0);
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    await vi.waitFor(() => expectExactDirectory(list));
    for (const exact of ['岐阜縣', photo.caption, photo.author, photo.originalTitle!, photo.attributionNote!, '依相同條款分享']) {
      expect(list.textContent).toContain(exact);
    }
    expect(list.querySelector(`a[href="${photo.sourceUrl}"]`)?.textContent).toBe(photo.author);
    expect(list.querySelector(`a[href="${photo.licenseUrl}"]`)?.textContent).toBe(photo.license);
    details.open = false;
    expect(readingText(document.querySelector('main')!)).not.toContain(photo.author);
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    expectExactDirectory(list);
  });

  it('opens the county directory from its index/deep link', async () => {
    window.history.replaceState({}, '', '/photo-credits.html#credit-prefectures');
    await import('../src/photo-credits');
    const details = document.querySelector<HTMLDetailsElement>('#credit-prefectures')!;
    expect(details.open).toBe(true);
    await vi.waitFor(() => expectExactDirectory(document.querySelector('#prefecture-photo-credits')!));
    details.open = false;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(details.open).toBe(true);
  });

  it('loads the full mountain photo attribution directory on demand', async () => {
    await import('../src/photo-credits');
    const details = document.querySelector<HTMLDetailsElement>('#credit-mountains')!;
    const list = document.querySelector('#mountain-photo-credits')!;
    expect(details.open).toBe(false);
    expect(list.children).toHaveLength(0);
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    await vi.waitFor(() => expectMountainDirectory(list));
    expect(list.textContent).toContain('十勝岳');
    expect(list.textContent).toContain('武尊山');
    expect(list.textContent).toContain('原作：');
    details.open = false;
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    expectMountainDirectory(list);
  });

  it('opens and renders the mountain directory from its index/deep link', async () => {
    window.history.replaceState({}, '', '/photo-credits.html#credit-mountains');
    await import('../src/photo-credits');
    const details = document.querySelector<HTMLDetailsElement>('#credit-mountains')!;
    expect(details.open).toBe(true);
    await vi.waitFor(() => expectMountainDirectory(document.querySelector('#mountain-photo-credits')!));
    details.open = false;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(details.open).toBe(true);
  });
});
