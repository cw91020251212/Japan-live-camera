// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createArticlePhoto, getArticlePhotos, normalizeArticlePhotos, appendGuideArticlePhoto, type ArticlePhoto } from '../src/article-photos';
import { normalizeExtraPhotos } from '../src/extra-photos';
import { appendMascotStaticEmbed } from '../src/mascot-static-embeds';
import { travelAnchor } from '../src/travel-anchor';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { bindTravelTargets } from '../src/travel-target';

vi.mock('../data/mascot-static-embeds.json?raw', async () => {
  const fs = await import('node:fs');
  const rows = JSON.parse(fs.readFileSync('data/mascot-static-embeds.json', 'utf8')).map((row: any) => {
    const copy = structuredClone(row); delete copy.evidence; return copy;
  });
  return { default: JSON.stringify(rows) };
});

const reviewed = JSON.parse(readFileSync('data/article-intact-photo-approvals.json', 'utf8')) as ArticlePhoto[];
const copy = (row = reviewed[0]): any => structuredClone(row);
const publicReviewed = reviewed.map(row => { const value = copy(row); delete value.rights.evidence; return value; });
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

describe('individually approved unchanged documentary mascot photographs', () => {
  it('accepts only the exact eleven reviewed originals, preserves all metadata and re-normalizes safely', () => {
    expect(reviewed.map(row => row.code)).toEqual(['02', '03', '10', '15', '17', '26', '27', '30', '32', '36', '44']);
    expect(normalizeArticlePhotos(reviewed)).toEqual(publicReviewed);
    expect(normalizeArticlePhotos(normalizeArticlePhotos(reviewed))).toEqual(publicReviewed);
    expect(normalizeArticlePhotos([reviewed[0], reviewed[0]])).toEqual([publicReviewed[0]]);
    const reordered = { rights: copy().rights, photo: copy().photo, title: reviewed[0].title, kind: reviewed[0].kind, code: reviewed[0].code };
    expect(normalizeArticlePhotos([reordered])).toEqual([publicReviewed[0]]);
  });

  it('rejects changed source, license, title, dimensions, identity, credits, hash and purpose', () => {
    const changes = [
      (x: any) => x.photo.sourceUrl += '?different=1',
      (x: any) => x.photo.url = x.photo.url.replace('intact', 'mascot'),
      (x: any) => x.photo.license = 'CC BY 2.0',
      (x: any) => x.photo.licenseUrl = 'https://creativecommons.org/licenses/by/2.0/',
      (x: any) => x.photo.width++, (x: any) => x.photo.height++,
      (x: any) => x.photo.originalTitle = 'different photograph',
      (x: any) => x.photo.alt = 'incidental mask', (x: any) => x.photo.caption += ' 官方核准',
      (x: any) => x.photo.author = 'unknown', (x: any) => x.photo.media = 'illustration',
      (x: any) => x.photo.role = 'portrait', (x: any) => x.role = 'portrait',
      (x: any) => x.rights.sourceSha256 = '', (x: any) => x.rights.sourceSha256 = '0'.repeat(64),
      (x: any) => x.rights.sourceSha256 = 'a'.repeat(64),
      (x: any) => x.rights.sourceImageUrl += '?altered=1',
      (x: any) => x.rights.useContext = 'marketing', (x: any) => x.rights.useContext = '',
      (x: any) => x.rights.intactPhoto = false, (x: any) => x.rights.grantVerified = true,
      (x: any) => x.rights.creditLine = '', (x: any) => x.rights.characterCredit = '只有名字',
      (x: any) => x.rights.characterRightsUrl = 'https://example.com/permission',
      (x: any) => x.rights.evidence = 'unreviewed',
      (x: any) => { x.code = '24'; x.title = '伊勢神宮內宮'; },
      (x: any) => { x.code = '10'; x.title = '上野由岐子：高崎站的金色郵筒'; },
      (x: any) => { x.code = '13'; x.title = '葛飾北齋的畫室'; },
    ];
    for (const row of reviewed) for (const change of changes) {
      const x = copy(row); change(x);
      expect(normalizeArticlePhotos([x]), row.code + ' ' + change.toString()).toEqual([]);
    }
    for (const key of ['intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext', 'characterRightsUrl', 'characterCredit', 'creditLine']) {
      const x = copy(); delete x.rights[key]; expect(normalizeArticlePhotos([x])).toEqual([]);
    }
  });

  it('does not widen ordinary licenses or the strict portrait parser', () => {
    for (const row of reviewed) {
      const x = copy(row);
      for (const key of ['intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext']) delete x.rights[key];
      expect(normalizeArticlePhotos([x])).toEqual([]);
      expect(normalizeExtraPhotos([{ ...x.photo, code: x.code, role: 'portrait', guideTitle: x.title, url: '/photos/extra-test.webp' }])).toEqual([]);
    }
  });

  it('keeps original bytes and dimensions, including the true native 240×320 Oita original', () => {
    for (const row of reviewed) {
      const bytes = readFileSync('public' + row.photo.url);
      expect(digest(bytes)).toBe(row.rights.sourceSha256);
      expect(digest(Buffer.concat([bytes, Buffer.from('changed')]))).not.toBe(row.rights.sourceSha256);
      expect(row.photo.url).toBe(`/photos/article-${row.code}-intact-${digest(bytes)}.jpg`);
    }
    const oita = reviewed.find(row => row.code === '44')!;
    expect(oita.photo).toMatchObject({ width: 240, height: 320, sourceUrl: 'https://www.flickr.com/photos/nakayalog/251183294/' });
    expect(oita.photo.sourceUrl).not.toContain('yurucaharamascot');
  });

  it('renders full-frame without enlargement, with concise attribution and full rights in disclosure', () => {
    for (const row of reviewed) {
      const figure = createArticlePhoto(row);
      const image = figure.querySelector('img')!;
      expect(image.getAttribute('src')).toBe(row.photo.url);
      expect(image.width).toBe(row.photo.width); expect(image.height).toBe(row.photo.height);
      expect(image.style.maxWidth).toBe(`${row.photo.width}px`);
      expect(image.closest('a')?.href).toBe(row.photo.sourceUrl);
      const provenance = figure.querySelector('.pf-article-intact-provenance')!;
      expect(provenance.closest('details')).toBeNull();
      expect(provenance.textContent).toContain(row.photo.originalTitle);
      expect(provenance.textContent).toContain(row.photo.author);
      expect(provenance.querySelectorAll('a')[0].href).toBe(row.photo.sourceUrl);
      expect(provenance.querySelectorAll('a')[1].href).toBe(row.photo.licenseUrl);
      expect(provenance.querySelectorAll('a')[1].textContent).toBe(row.photo.license.match(/CC [A-Z-]+ 2\.0/)![0]);
      expect(figure.querySelector('.pf-article-intact-label')?.textContent).toContain('非商業文化／旅遊教育');
      expect(figure.textContent).not.toContain((row.rights as any).evidence);
      expect(figure.querySelectorAll('.pf-article-creditline')).toHaveLength(1);
      expect(figure.textContent).toContain('不作廣告、商品或代言');
    }
    const css = readFileSync('src/guide-inline-photos.css', 'utf8');
    const scoped = css.slice(css.indexOf('.pf-page .pf-article-intact-photo .lg-inline-image'));
    expect(scoped).toContain('height: auto'); expect(scoped).toContain('object-fit: contain');
    expect(scoped).toContain('aspect-ratio: auto'); expect(scoped).toContain('clip-path: none');
    expect(scoped).not.toContain('object-fit: cover');
  });

  it('renders all eleven in the real default prefecture integration, once with complete accessible credits', () => {
    for (const row of reviewed) {
      const root = document.createElement('main'); document.body.append(root);
      try {
        window.history.replaceState({}, '', `/places/${row.code}`);
        mountPrefecture(root, { cameras: [], doors: [] }, PREFECTURES.find(pref => pref.code === row.code)!);
        const entry = root.querySelector<HTMLElement>(`#${travelAnchor('guide', row.title)}`)!;
        expect(entry.getAttribute('aria-label')).toBe(row.title);
        const figure = entry.querySelector('.pf-article-intact-photo')!;
        expect(entry.querySelectorAll('.pf-article-intact-photo img')).toHaveLength(1);
        expect(root.querySelectorAll(`img[src="${row.photo.url}"]`)).toHaveLength(1);
        expect(figure.previousElementSibling?.className).toBe('lg-item-text');
        const details = figure.querySelector('details')!;
        expect(details.open).toBe(false);
        expect(details.textContent).toContain(row.rights.creditLine);
        expect(details.textContent).toContain(row.rights.characterCredit);
        expect(details.textContent).toContain(row.photo.license);
        expect(details.querySelector('.pf-article-intact-label')).not.toBeNull();
        expect(details.querySelector('.pf-article-creditline')).not.toBeNull();
        const visible = figure.querySelector('figcaption')!.cloneNode(true) as HTMLElement;
        visible.querySelector('details')!.remove();
        expect(visible.querySelectorAll('.pf-article-intact-provenance')).toHaveLength(1);
        expect(visible.textContent).not.toMatch(/攝影授權不等於|未取得商業用途|本站限|不作廣告|許可範圍/);
        for (const anchor of Array.from(figure.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'))) {
          expect(anchor.getAttribute('aria-label')).toContain('新分頁');
          expect(anchor.rel).toContain('noopener'); expect(anchor.rel).toContain('noreferrer');
        }
        for (const url of [row.photo.sourceUrl, row.photo.licenseUrl, row.rights.termsUrl, row.rights.characterRightsUrl]) {
          expect(Array.from(figure.querySelectorAll<HTMLAnchorElement>('a')).some(anchor => anchor.href === url)).toBe(true);
        }
        const normalized = getArticlePhotos(row.code).find(photo => photo.title === row.title)!;
        expect(normalizeArticlePhotos([normalized])).toEqual([normalized]);
        const tampered = structuredClone(normalized); tampered.rights.sourceSha256 = 'a'.repeat(64);
        expect(normalizeArticlePhotos([tampered])).toEqual([]);
      } finally { bindTravelTargets(root, null); root.remove(); }
    }
  }, 20000);

  it('mounts locally once and prevents a second static Flickr/banner surface', () => {
    for (const row of reviewed) {
      const entry = document.createElement('article'); entry.id = travelAnchor('guide', row.title);
      entry.setAttribute('aria-label', row.title); entry.innerHTML = '<div class="lg-item-text">正文</div>';
      appendGuideArticlePhoto(entry, row.code, row.title, 'mascot', [row]);
      appendGuideArticlePhoto(entry, row.code, row.title, 'mascot', [row]);
      expect(entry.querySelectorAll('img')).toHaveLength(1);
      expect(appendMascotStaticEmbed(entry, row.code, row.title, 'mascot')).toBe(false);
      expect(entry.querySelector('.lg-mascot-static-embed')).toBeNull();
    }
  });
});
