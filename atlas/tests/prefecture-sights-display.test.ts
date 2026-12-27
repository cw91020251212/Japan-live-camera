// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { bindTravelTargets } from '../src/travel-target';

const shizuoka = PREFECTURES.find(prefecture => prefecture.code === '22')!;
let root: HTMLElement;

beforeEach(() => {
  document.body.innerHTML = '';
  history.replaceState({}, '', '/places/22/');
  root = document.createElement('main');
  document.body.append(root);
});
afterEach(() => { bindTravelTargets(root, null); root.remove(); });

describe('Shizuoka sightseeing entry point', () => {
  it('renders every candidate attraction with practical external links and maps', () => {
    mountPrefecture(root, { cameras: [], doors: [] }, shizuoka);
    const sights = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'));
    expect(sights).toHaveLength(12);
    for (const [index, sight] of sights.entries()) {
      expect(sight.querySelector('a.pf-sight-source')).not.toBeNull();
      expect(sight.querySelectorAll('a.pf-sight-map, a.place-location-map')).toHaveLength(1);
      if (index < 10) expect(sight.querySelectorAll('.pf-sight-links a').length).toBeGreaterThanOrEqual(2);
    }
    expect(root.querySelector('.pf-section-hint')?.textContent).toContain('地圖');
  });

  it('links Fuji heritage properties to their Atlas entry but not the interpretation centre', () => {
    mountPrefecture(root, { cameras: [], doors: [] }, shizuoka);
    const heritageSights = ['富士山（靜岡側）', '白糸瀑布', '三保松原', '富士山本宮淺間大社'];
    for (const name of heritageSights) {
      const sight = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'))
        .find(item => item.querySelector('.pf-sight-name')?.textContent?.includes(name));
      expect(sight?.querySelector('a.pf-sight-heritage')?.getAttribute('href')).toBe('/places/22/#world-heritage-1418');
    }
    const centre = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'))
      .find(item => item.querySelector('.pf-sight-name')?.textContent?.includes('靜岡縣富士山世界遺產中心'));
    expect(centre?.querySelector('a.pf-sight-heritage')).toBeNull();
  });
});
