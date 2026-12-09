// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { getExtraPhotos, normalizeExtraPhotos } from '../src/extra-photos';
import { mountPrefecture } from '../src/prefecture-page';
import { getPrefectureProfile } from '../src/prefecture-profiles';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import { findTravelTarget } from '../src/travel-target';

// Deliberately not skipped: the final deliverable must contain usable real data,
// not only fixture-driven gallery markup or an empty optional glob.
describe('real additional scenery assets', () => {
  it('ships a nonempty reviewed data array, valid local WebP assets and matching grouped data', () => {
    const path = `${process.cwd()}/data/extra-photos.json`;
    expect(existsSync(path), 'the real photography dataset must be delivered').toBe(true);
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    const photos = normalizeExtraPhotos(raw);
    expect(Array.isArray(raw)).toBe(true);
    expect(photos.length).toBeGreaterThan(0);
    expect(photos).toHaveLength(raw.length);
    for (const photo of photos) {
      const asset = readFileSync(`${process.cwd()}/public${photo.url}`);
      expect(asset.length).toBeGreaterThan(100);
      expect(asset.toString('ascii', 0, 4)).toBe('RIFF');
      expect(asset.toString('ascii', 8, 12)).toBe('WEBP');
      expect(getExtraPhotos(photo.code)).toContainEqual(photo);
    }
    expect(getExtraPhotos('48')).toEqual([]);
    const first = photos[0];
    const copies = getExtraPhotos(first.code);
    copies[0].caption = 'changed by caller';
    expect(getExtraPhotos(first.code)[0].caption).toBe(first.caption);
  });

  it('displays every real additional image once with photographer credit, license links and one scoped LIVE CAM', () => {
    const raw = JSON.parse(readFileSync(`${process.cwd()}/data/extra-photos.json`, 'utf8'));
    const photos = normalizeExtraPhotos(raw);
    expect(photos.length).toBeGreaterThan(0);
    for (const code of new Set(photos.map(photo => photo.code))) {
      const pref = PREFECTURES.find(pref => pref.code === code)!;
      const root = document.createElement('main');
      window.history.replaceState({}, '', `/places/${code}`);
      mountPrefecture(root, { cameras: [], doors: [] }, pref);
      const originals = getPrefectureProfile(code).photo;
      const grouped = getExtraPhotos(code);
      for (const photo of grouped) {
        const images = Array.from(root.querySelectorAll<HTMLImageElement>(`img[src="${photo.url}"]`))
          .filter(image => !image.closest('.pf-sight-photo'));
        expect(images).toHaveLength(1);
        if (originals?.url === photo.url) continue;
        const figure = images[0].closest('figure')!;
        expect(figure.querySelector('.pf-extra-author')?.textContent).toContain(photo.author);
        expect(figure.querySelector<HTMLAnchorElement>('.pf-extra-source')?.href).toBe(photo.sourceUrl);
        expect(figure.querySelector<HTMLAnchorElement>('.pf-extra-license')?.href).toBe(photo.licenseUrl);
        expect(figure.querySelector('.pf-extra-license')?.textContent).toBe(photo.license);
        expect(images[0].loading).toBe('lazy');
        expect(images[0].closest('details')).toBeNull();
        if (photo.guideTitle) {
          const entry = findTravelTarget(root, `#${travelAnchor('guide', photo.guideTitle)}`)!;
          const caption = findTravelTarget(root, `#${travelAnchor('photo', photo.caption)}`)!;
          const jump = entry.querySelector<HTMLAnchorElement>(`a[href="#${caption.id}"]`)!;
          expect(jump.textContent).toBe(`看實景相片（${photo.caption}）`);
          expect(caption.querySelector(`a[href="#${entry.id}"]`)).not.toBeNull();
        }
      }
      if (!originals) {
        expect(root.querySelector('.pf-extra-lead img')?.getAttribute('src')).toBe(grouped[0].url);
        expect(root.querySelector('.pf-photo-image')).toBeNull();
      } else {
        expect(root.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(originals.url);
        expect(root.querySelector('.pf-extra-lead')).toBeNull();
      }
      const maps = root.querySelectorAll<HTMLAnchorElement>('a[href^="/map/"]');
      expect(maps).toHaveLength(1);
      expect(maps[0].textContent).toContain('LIVE CAM');
      expect(maps[0].getAttribute('href')).toBe(`/map/${pref.regionId}?pref=${code}`);
      expect(root.querySelector('.pf-extra-grid:empty')).toBeNull();
    }
  });
});
