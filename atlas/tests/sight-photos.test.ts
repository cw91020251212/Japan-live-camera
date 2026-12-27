// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import rawBindings from '../data/sight-photos.json';
import sights from '../data/prefecture-sights.json';
import { createExtraPhoto, getExtraPhotos } from '../src/extra-photos';
import { createSightPhoto, normalizeSightPhotos } from '../src/sight-photos';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { getLocalGuide } from '../src/local-guide-data';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import { findTravelTarget } from '../src/travel-target';
import type { Catalog } from '../src/catalog';
import articlePhotos from '../data/article-photos.json';

const bindings = normalizeSightPhotos(rawBindings);
const catalog: Catalog = { cameras: [], doors: [] };
afterEach(() => { document.body.replaceChildren(); });

describe('exact sight photo bindings', () => {
  it('keeps every reviewed binding tied to a canonical sight and an existing same-county scene', () => {
    const normalized = normalizeSightPhotos(rawBindings);
    expect(normalized).toHaveLength(rawBindings.length);
    expect(normalized.length).toBeGreaterThanOrEqual(18);
    expect(new Set(normalized.map(item => `${item.code}:${item.sightUrl}`)).size).toBe(normalized.length);
    for (const binding of normalized) {
      expect((sights as Record<string, { name: string; url: string }[]>)[binding.code]).toContainEqual(expect.objectContaining({ name: binding.sightName, url: binding.sightUrl }));
      const extra = binding.photo ?? getExtraPhotos(binding.code).find(photo => photo.url === binding.photoUrl);
      const hero = getPrefectureProfile(binding.code).photo;
      expect(extra || (hero?.url === binding.photoUrl && hero)).toBeTruthy();
      expect(existsSync(`${process.cwd()}/public${extra?.url ?? hero!.url}`)).toBe(true);
      if (extra) {
        expect(extra.role).not.toBe('portrait');
        const guide = getLocalGuide(binding.code);
        expect(['people', 'athlete']).not.toContain(guide?.items.find(item => item.title === extra.guideTitle)?.category);
        if (!binding.photo) expect(binding.matchTitle).toBe(extra.caption);
      } else if (binding.code === '02') {
        expect(binding.matchTitle).toBe('弘前城與櫻花');
        expect(readFileSync('docs/photo-credits.md', 'utf8')).toContain(binding.matchTitle);
      } else expect(binding.matchTitle).toBe(hero!.alt);
    }
  });

  it('rejects fuzzy names, changed official URLs, wrong counties, missing evidence and ambiguous record formats', () => {
    const original = bindings[0];
    const validPhoto = getExtraPhotos('10')[0];
    expect(normalizeSightPhotos([
      { ...original, sightName: `${original.sightName}附近` },
      { ...original, sightUrl: original.sightUrl.replace('1836', '1847') },
      { ...original, code: '01' }, { ...original, evidence: '' },
      { ...original, photo: validPhoto },
      { ...original, photoUrl: undefined, photo: validPhoto },
    ])).toEqual([]);
    expect(normalizeSightPhotos([original, original])).toHaveLength(1);
    expect(normalizeSightPhotos(null)).toEqual([]);
  });

  it('shows one credited local photo thumbnail for every Shizuoka sightseeing card', () => {
    const root = document.createElement('main'); document.body.append(root);
    const prefecture = PREFECTURES.find(item => item.code === '22')!;
    window.history.replaceState({}, '', '/places/22?area=chubu');
    mountPrefecture(root, catalog, prefecture);
    const entries = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'));
    const shizuokaBindings = bindings.filter(item => item.code === '22');
    expect(entries).toHaveLength(12);
    expect(shizuokaBindings).toHaveLength(11);
    for (const entry of entries) {
      const sightName = entry.getAttribute('aria-label')!;
      const binding = shizuokaBindings.find(item => item.sightName === sightName);
      const article = articlePhotos.find(item => item.code === '22' && item.kind === 'sight' && item.title === sightName);
      const photo = binding?.photo ?? article?.photo;
      const image = entry.querySelector<HTMLImageElement>('.pf-sight-photo img');
      expect(image).not.toBeNull();
      expect(photo).toBeDefined();
      expect(image!.getAttribute('src')).toBe(photo!.url);
      expect(existsSync(`public${image!.getAttribute('src')}`)).toBe(true);
      expect(image!.alt).toBe(photo!.alt);
      expect(entry.querySelector('.pf-extra-place')?.textContent).toBe(photo!.caption);
      expect(entry.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${photo!.author}`);
      expect(entry.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(photo!.sourceUrl);
      expect(entry.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(photo!.licenseUrl);
      if (photo!.license.startsWith('CC BY')) {
        const note = sightName === '航空自衛隊濱松宣傳館'
          ? '已轉為 WebP；尺寸不變，未裁切。'
          : '已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。';
        expect(photo!.attributionNote).toBe(note);
        expect(entry.querySelector('.pf-extra-attribution-note')?.textContent).toBe(note);
      } else if (photo!.attributionNote) {
        expect(entry.querySelector('.pf-extra-attribution-note')?.textContent).toBe(photo!.attributionNote);
      } else expect(entry.querySelector('.pf-extra-attribution-note')).toBeNull();
    }
  });

  it('accepts a full new legal scenery record without inserting it in the general photo library', () => {
    const sight = sights['01'][0];
    const photo = { ...getExtraPhotos('01')[0], url: '/photos/extra-sight-01-test.webp', caption: '五稜郭塔', alt: '五稜郭塔外觀',
      role: 'photo' as const, attributionNote: '已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。', guideTitle: undefined };
    const input = normalizeSightPhotos([{ code: '01', sightName: sight.name, sightUrl: sight.url, photo, matchTitle: photo.caption, evidence: 'Verified exact source and public-domain release.' }]);
    expect(input).toHaveLength(1);
    const licensed = normalizeSightPhotos([{ ...input[0], photo: { ...photo, license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' } }]);
    expect(licensed).toHaveLength(1);
    const figure = createSightPhoto('01', sight, [], undefined, input)!;
    expect(figure.querySelector('img')?.getAttribute('src')).toBe('/photos/extra-sight-01-test.webp');
    expect(figure.querySelector('img')?.loading).toBe('lazy');
    expect(figure.querySelector('.pf-extra-attribution-note')?.textContent).toBe(photo.attributionNote);
    expect(getExtraPhotos('01').some(item => item.url === photo.url)).toBe(false);
    for (const invalid of [{ ...photo, role: 'portrait' }, { ...photo, attributionNote: '未核准的修改說明' },
      { ...photo, sourceUrl: 'javascript:alert(1)' }, { ...photo, width: 0 }, { ...photo, license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' }]) {
      expect(normalizeSightPhotos([{ ...input[0], photo: invalid }])).toEqual([]);
    }
  });

  it('cannot borrow another county, people photo or unresolved safe-looking URL', () => {
    const sight = sights['01'][0];
    const identity = { code: '01', sightName: sight.name, sightUrl: sight.url, matchTitle: sight.name, evidence: 'test' };
    const other = getExtraPhotos('23')[0];
    expect(createSightPhoto('01', sight, [other], undefined, [{ ...identity, photoUrl: other.url }])).toBeUndefined();
    expect(createSightPhoto('01', sight, [], undefined, [{ ...identity, photoUrl: '/photos/extra-made-up.webp' }])).toBeUndefined();
    const people = getExtraPhotos('01').find(photo => photo.guideTitle?.startsWith('髙木美帆'))!;
    expect(people).toBeTruthy();
    expect(createSightPhoto('01', sight, [people], undefined, [{ ...identity, photoUrl: people.url }])).toBeUndefined();
  });
});

describe('sight paragraph rendering regression', () => {
  it.each(PREFECTURES)('$code preserves its directory sights, external links, anchors and one map action', pref => {
    const root = document.createElement('main'); document.body.append(root);
    window.history.replaceState({}, '', `/places/${pref.code}?area=north`);
    mountPrefecture(root, catalog, pref);
    const entries = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'));
    const canonical = (sights as Record<string, typeof sights['01']>)[pref.code];
    expect(entries).toHaveLength(pref.code === '22' ? 12 : 2);
    entries.forEach((entry, index) => {
      const sight = canonical[index];
      expect(entry.id).toBe(travelAnchor('sight', sight.name));
      expect(entry.querySelector('.pf-sight-description')?.textContent).toBe(sight.description);
      expect(entry.querySelector<HTMLAnchorElement>('.pf-sight-source')?.href).toBe(sight.url);
      const source = entry.querySelector<HTMLAnchorElement>('.pf-sight-source')!;
      expect(source.target).toBe('_blank');
      expect(source.rel).toContain('noopener');
      const binding = bindings.find(item => item.code === pref.code && item.sightName === sight.name && item.sightUrl === sight.url);
      const article = articlePhotos.find(item => item.code === pref.code && item.kind === 'sight' && item.title === sight.name);
      const articleFigures = entry.querySelectorAll('.pf-sight-photo.pf-article-photo');
      expect(articleFigures).toHaveLength(article && !binding?.photo ? 1 : 0);
      if (article && !binding?.photo) {
        const figure = articleFigures[0];
        const image = figure.querySelector<HTMLImageElement>('img')!;
        expect(image.getAttribute('src')).toBe(article.photo.url);
        expect(image.alt).toBe(article.photo.alt);
        expect(image.loading).toBe('lazy');
        expect(image.decoding).toBe('async');
        expect(figure.previousElementSibling).toBe(entry.querySelector('.pf-sight-description'));
        expect(figure.getAttribute('data-article-photo')).toBe(`${pref.code}:sight:${sight.name}`);
        expect(figure.querySelector('.pf-extra-place')?.textContent).toBe(article.photo.caption);
        expect(figure.querySelector<HTMLDetailsElement>('figcaption details')?.open).toBe(false);
        expect(figure.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(article.photo.sourceUrl);
        expect(figure.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(article.photo.licenseUrl);
        expect(figure.querySelector('[id], [data-travel-target]')).toBeNull();
      }
      const figures = entry.querySelectorAll('.pf-sight-photo:not(.pf-article-photo)');
      const shared = entry.querySelector<HTMLAnchorElement>('.pf-sight-photo-link a');
      if (!binding) {
        expect(figures).toHaveLength(0);
        expect(shared).toBeNull();
        return;
      }
      if (binding.photo) {
        expect(figures).toHaveLength(1);
        expect(shared).toBeNull();
        const photoFigure = figures[0];
        const photoImage = photoFigure.querySelector<HTMLImageElement>('img')!;
        expect(photoImage.getAttribute('src')).toBe(binding.photo.url);
        expect(photoImage.alt).toBe(binding.photo.alt);
        expect(photoFigure.querySelector('.pf-extra-place')?.textContent).toBe(binding.photo.caption);
        expect(photoFigure.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${binding.photo.author}`);
        expect(photoFigure.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(binding.photo.sourceUrl);
        expect(photoFigure.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(binding.photo.licenseUrl);
        expect(photoFigure.querySelector('figcaption details')).not.toBeNull();
        photoImage.dispatchEvent(new Event('error'));
        expect(photoFigure.querySelector('img')).toBeNull();
        expect(entry.querySelector('.pf-sight-description')?.textContent).toBe(sight.description);
        return;
      }
      expect(figures).toHaveLength(0);
      expect(shared).not.toBeNull();
      expect(shared!.target).toBe('');
      expect(shared!.textContent).toBe(`看實景相片（${binding.matchTitle}）`);
      const caption = findTravelTarget(root, shared!.getAttribute('href'))!;
      expect(caption).not.toBeNull();
      const figure = caption.closest('figure')!;
      const image = figure.querySelector<HTMLImageElement>('img')!;
      expect(image.getAttribute('src')).toBe(binding.photoUrl);
      expect(root.querySelectorAll(`img[src="${image.getAttribute('src')}"]`)).toHaveLength(1);
      expect(image.alt).not.toBe('');
      expect(figure.querySelector('figcaption details')).not.toBeNull();
      expect(caption.hasAttribute('data-travel-target')).toBe(true);
      const extra = binding.photo ?? getExtraPhotos(pref.code).find(photo => photo.url === binding.photoUrl);
      if (extra) {
        expect(figure.querySelector('.pf-extra-author')?.textContent).toBe(`攝影：${extra.author}`);
        expect(figure.querySelector('.pf-extra-source')?.getAttribute('href')).toBe(extra.sourceUrl);
        expect(figure.querySelector('.pf-extra-license')?.getAttribute('href')).toBe(extra.licenseUrl);
      } else {
        const hero = getPrefectureProfile(pref.code).photo!;
        expect(figure.querySelector('.pf-caption-place')?.textContent).toBe(hero.alt);
        expect(figure.querySelector('.pf-credit.pf-external')?.getAttribute('href')).toBe(hero.creditUrl);
      }
      if (pref.code === '34' && sight.name === '嚴島神社') {
        expect(entry.querySelector('img[src="/photos/article-34-9a0e19c532dd0e79.jpg"]')).not.toBeNull();
      }
      image.dispatchEvent(new Event('error'));
      expect(figure.querySelector('img')).toBeNull();
      expect(entry.querySelector('.pf-sight-description')?.textContent).toBe(sight.description);
    });
    const inlineCount = bindings.filter(item => item.code === pref.code && item.photo).length;
    expect(root.querySelectorAll('.pf-sight-photo-link')).toHaveLength(bindings.filter(item => item.code === pref.code && !item.photo).length);
    const expectedArticles = articlePhotos.filter(item => item.code === pref.code && item.kind === 'sight'
      && !bindings.some(binding => binding.code === item.code && binding.sightName === item.title && binding.photo));
    expect(root.querySelectorAll('.pf-sight-photo:not(.pf-article-photo)')).toHaveLength(inlineCount);
    expect(Array.from(root.querySelectorAll('.pf-sight-photo.pf-article-photo img'), image => image.getAttribute('src')).sort())
      .toEqual(expectedArticles.map(item => item.photo.url).sort());
    expect(root.querySelectorAll('.pf-sight-photo')).toHaveLength(inlineCount + expectedArticles.length);
    expect(root.querySelector('.pf-extra-gallery .pf-sight-photo, .pf-hero .pf-sight-photo, .lg-item .pf-sight-photo')).toBeNull();
    expect(root.querySelectorAll('.pf-map-link')).toHaveLength(1);
    const ids = Array.from(root.querySelectorAll('[id]'), node => node.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses full-frame scoped CSS without touching the hero crop design', () => {
    const css = readFileSync('src/prefecture-page.css', 'utf8');
    expect(css).toMatch(/\.pf-page \.pf-sight-photo \.pf-extra-image \{[^}]*height: auto;[^}]*aspect-ratio: auto;[^}]*object-fit: contain/);
    expect(css).toMatch(/\.pf-page \.pf-photo-image \{[^}]*object-fit: cover/);
  });
});
