import { describe, expect, it, vi } from 'vitest';
import { dataSplitPlugin } from '../scripts/data-split-plugin';

const EXPECTED_URLS = [
  '/photos/shizuoka-sight-22-mount-fuji.webp',
  '/photos/shizuoka-sight-22-fuji-world-heritage-center.webp',
  '/photos/shizuoka-sight-22-shiraito-falls.webp',
  '/photos/shizuoka-sight-22-miho-no-matsubara.webp',
  '/photos/shizuoka-sight-22-sengen-taisha.webp',
  '/photos/shizuoka-sight-22-chibi-maruko-land-location.webp',
  '/photos/shizuoka-sight-22-mishima-skywalk.webp',
  '/photos/shizuoka-sight-22-moa-museum-atami.webp',
  '/photos/shizuoka-sight-22-nihondaira-yume-terrace.webp',
  '/photos/shizuoka-sight-22-kunozan-toshogu.webp',
  '/photos/shizuoka-sight-22-hamamatsu-air-park.webp',
];
const ALLOWED_NOTES = new Set([
  '已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。',
  '已轉為 WebP；尺寸不變，未裁切。',
]);

function loadShizuokaBundle() {
  const plugin: any = dataSplitPlugin();
  plugin.configResolved({ root: process.cwd(), command: 'build' });
  const id = plugin.resolveId('virtual:prefecture-bundle/22');
  expect(id).toBe('\0virtual:prefecture-bundle/22');
  const moduleSource = plugin.load.call({ addWatchFile: vi.fn() }, id);
  return JSON.parse(moduleSource.replace(/^export default /, '').replace(/;\s*$/, ''));
}

describe('production Shizuoka prefecture bundle', () => {
  it('emits all approved sight photos with their allowlisted attribution notes and no private evidence', () => {
    const bundle = loadShizuokaBundle();
    expect(bundle.code).toBe('22');
    expect(bundle.sightPhotos.map((entry: any) => entry.photo.url).sort()).toEqual([...EXPECTED_URLS].sort());

    for (const { photo } of bundle.sightPhotos) {
      expect(photo.role).toBe('photo');
      expect(ALLOWED_NOTES.has(photo.attributionNote)).toBe(true);
      expect(photo.url).toMatch(/^\/photos\/shizuoka-sight-22-[a-z0-9-]+\.webp$/);
      expect(photo.evidence).toBeUndefined();
    }
    expect(bundle.sightPhotos.filter((entry: any) => entry.photo.attributionNote === '已轉為 WebP；尺寸不變，未裁切。'))
      .toHaveLength(1);
  });
});
