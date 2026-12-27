// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mountPrefecture } from '../src/prefecture-page';
import { PREFECTURES } from '../src/regions';
import { bindTravelTargets } from '../src/travel-target';
import { getPrefectureSights } from '../src/prefecture-sights';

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
    expect(root.querySelector('.pf-section-hint')?.textContent).toContain('影片縮圖');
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

describe('Attraction video cards', () => {
  it('has a titled YouTube video and canonical thumbnail for every attraction in all 47 prefectures', () => {
    expect(PREFECTURES).toHaveLength(47);
    for (const prefecture of PREFECTURES) {
      const sights = getPrefectureSights(prefecture.code);
      expect(sights, prefecture.zh).not.toHaveLength(0);
      for (const sight of sights) {
        const video = sight.video;
        expect(video?.title.trim(), `${prefecture.zh}: ${sight.name}`).not.toBe('');
        expect(video?.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
        expect(video?.url).toBe(`https://www.youtube.com/watch?v=${video?.videoId}`);
        expect(video?.thumbnailUrl).toBe(`https://i.ytimg.com/vi/${video?.videoId}/hqdefault.jpg`);
        expect(video?.matchType).toMatch(/^(exact|related_culture)$/);
      }
    }
  });

  it('renders a titled YouTube thumbnail link beside every attraction across all 47 prefectures', () => {
    for (const prefecture of PREFECTURES) {
      bindTravelTargets(root, null);
      mountPrefecture(root, { cameras: [], doors: [] }, prefecture);
      const rendered = Array.from(root.querySelectorAll<HTMLElement>('.pf-sight'));
      const expected = getPrefectureSights(prefecture.code);
      expect(rendered, prefecture.zh).toHaveLength(expected.length);
      for (const [index, sight] of rendered.entries()) {
        const video = expected[index].video!;
        const link = sight.querySelector<HTMLAnchorElement>('a.pf-sight-video');
        expect(link, `${prefecture.zh}: ${expected[index].name}`).not.toBeNull();
        expect(link?.href).toBe(video.url);
        expect(link?.target).toBe('_blank');
        expect(link?.rel).toContain('noopener');
        expect(link?.rel).toContain('noreferrer');
        expect(link?.querySelector('img')?.src).toBe(video.thumbnailUrl);
        expect(link?.querySelector('img')?.loading).toBe('lazy');
        expect(link?.querySelector('.pf-sight-video-title')?.textContent).toBe(video.title);
      }
    }
  }, 20_000);
});
