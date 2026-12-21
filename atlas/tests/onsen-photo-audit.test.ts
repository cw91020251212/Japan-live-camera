// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { mountOnsenMap } from '../src/onsen-map';
import { ONSEN_AREAS, ONSEN_PHOTOS, onsenVisualForArea } from '../src/onsen-data';

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) });
});

let root: HTMLElement;
beforeEach(() => {
  history.replaceState({}, '', '/onsen/');
  root = document.createElement('main');
  document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
});
afterEach(() => {
  root.remove();
  document.body.classList.remove('mt-mountain-detail-open');
  vi.restoreAllMocks();
});

const replacements = [
  ['和倉温泉', 'Totti', 'https://commons.wikimedia.org/wiki/File:Wakura_Onsen_200906-2.jpg', 'CC BY-SA 4.0'],
  ['石和温泉', 'Abasaa', 'https://commons.wikimedia.org/wiki/File:Isawa_Onsen_Hotel_Shinko.JPG', '公有領域'],
  ['湯の峰温泉', 'Nekosuki', 'https://commons.wikimedia.org/wiki/File:Tsuboyu_yunomineonsen1.JPG', 'CC BY-SA 4.0'],
  ['二日市温泉', '筑紫太郎', 'https://commons.wikimedia.org/wiki/File:Gozenyu_201508.JPG', 'CC BY-SA 4.0'],
  ['小浜温泉', 'Asturio Cantabrio', 'https://commons.wikimedia.org/wiki/File:Obama-Onsen_2026-07_ac_(2).jpg', 'CC BY-SA 4.0'],
  ['黒川温泉', 'sk01', 'https://commons.wikimedia.org/wiki/File:%E9%BB%92%E5%B7%9D%E6%B8%A9%E6%B3%89%E7%A9%B4%E6%B9%AF1_-_panoramio.jpg', 'CC BY-SA 3.0'],
] as const;

 describe('full onsen photo audit', () => {
  it('keeps only 71 onsen photos after removing bad images and adding six verified replacements', () => {
    expect(ONSEN_PHOTOS).toHaveLength(71);
    for (const [name, author, source, license] of replacements) {
      const photo = ONSEN_PHOTOS.find(item => item.name_ja === name);
      expect(photo, name).toBeTruthy();
      expect(photo?.author).toBe(author);
      expect(photo?.source_url).toBe(source);
      expect(photo?.license).toBe(license);
      expect(photo?.license_url).toMatch(/^https:\/\//);
      expect(photo?.alt && photo.caption).toBeTruthy();
      expect(photo?.modification_note).toBe('已縮放並轉為 WebP');
      expect(photo?.src).toMatch(/-audit-202612\.webp$/);
      expect(existsSync(resolve(process.cwd(), 'public', photo!.src)), photo?.src).toBe(true);
    }
  });

  it('shows an explicit pending-photo placeholder for the three removed unmatched areas', () => {
    for (const name of ['蔵王温泉', '皆生温泉', '青島温泉']) {
      const area = ONSEN_AREAS.find(item => item.name_ja === name);
      expect(area, name).toBeTruthy();
      expect(onsenVisualForArea(area!).kind, name).toBe('pending-photo');
    }
    expect(ONSEN_AREAS.filter(area => onsenVisualForArea(area).kind === 'pending-photo')).toHaveLength(8);
  });

  it('links retained public-domain photos to their specific Commons licensing sections', () => {
    for (const photo of ONSEN_PHOTOS.filter(item => /public domain|公有領域/i.test(item.license))) {
      expect(photo.license_url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File/);
      expect(photo.license_url).toContain('#Licensing');
    }
  });

  it('discloses image resizing and WebP conversion in the photo credit', () => {
    mountOnsenMap(root, new URLSearchParams());
    const card = Array.from(root.querySelectorAll<HTMLElement>('.on-area-card'))
      .find(item => item.querySelector('.on-area-card-japanese')?.textContent === '和倉温泉');
    expect(card?.querySelector('.on-photo-credit')?.textContent).toContain('圖片處理：已縮放並轉為 WebP');
  });
});
