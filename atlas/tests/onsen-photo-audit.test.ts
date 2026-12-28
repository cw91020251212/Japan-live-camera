// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { mountOnsenMap } from '../src/onsen-map';
import { ONSEN_AREAS, ONSEN_PHOTOS, onsenPhotosForArea, onsenVisualForArea } from '../src/onsen-data';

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
] as const;

 describe('full onsen photo audit', () => {
  it('keeps the remaining audit replacement photos as each area main image', () => {
    expect(ONSEN_PHOTOS).toHaveLength(211);
    for (const [name, author, source, license] of replacements) {
      const area = ONSEN_AREAS.find(item => item.name_ja === name);
      const photo = onsenPhotosForArea(area!)[0];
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

  it('replaces only the thirteen selected older mains and keeps the protected audit photos', () => {
    const replacements = [
      ['02', '酸ヶ湯温泉', 'photos/onsen-sukayu.webp', 'photos/extra-02-dfd3dcd428.webp'],
      ['02', '浅虫温泉', 'photos/onsen-asamushi.webp', 'photos/extra-02-d6e26908f1.webp'],
      ['04', '鳴子温泉郷', 'photos/onsen-04-鳴子温泉郷.webp', 'photos/extra-04-3f34e4227a.webp'],
      ['10', '伊香保温泉', 'photos/onsen-10-伊香保温泉.webp', 'photos/extra-10-2b251a8e6f.webp'],
      ['16', '宇奈月温泉', 'photos/onsen-unazuki.webp', 'photos/extra-16-1cfbba5e4a.webp'],
      ['17', '山代温泉', 'photos/onsen-17-山代温泉.webp', 'photos/extra-17-6ea99e8cb8.webp'],
      ['28', '有馬温泉', 'photos/onsen-28-有馬温泉.webp', 'photos/extra-28-3b2154d9e3.webp'],
      ['29', '十津川温泉', 'photos/onsen-29-十津川温泉.webp', 'photos/extra-29-5afb645dc0.webp'],
      ['41', '嬉野温泉', 'photos/onsen-41-嬉野温泉.webp', 'photos/extra-41-59a69339d8.webp'],
      ['44', '由布院温泉', 'photos/onsen-44-由布院温泉.webp', 'photos/extra-44-c428dad3cf.webp'],
      ['07', '土湯温泉', 'photos/onsen-07-土湯温泉.webp', 'photos/extra-07-833f83858e.webp'],
      ['25', 'おごと温泉', 'photos/onsen-25-おごと温泉.webp', 'photos/extra-25-f66fca14b9.webp'],
      ['32', '温泉津温泉', 'photos/onsen-32-温泉津温泉.webp', 'photos/extra-32-e98ae52448.webp'],
    ] as const;
    expect(replacements).toHaveLength(13);
    for (const [code, name, removed, promoted] of replacements) {
      const photos = onsenPhotosForArea({ prefecture_code: code, name_ja: name });
      expect(photos[0]?.src, name).toBe(promoted);
      expect(photos.filter(photo => photo.src === promoted), name).toHaveLength(1);
      expect(photos.some(photo => photo.src === removed), name).toBe(false);
      expect(existsSync(resolve(process.cwd(), 'public', removed)), removed).toBe(false);
      expect(existsSync(resolve(process.cwd(), 'public', promoted)), promoted).toBe(true);
    }
    const laterReplacements = [
      ['43', '黒川温泉', 'photos/onsen-43-黒川温泉-audit-202612.webp', 'photos/extra-43-f0e5770a55.webp'],
      ['41', '武雄温泉', 'photos/onsen-41-武雄温泉.webp', 'photos/extra-41-09274efdcf.webp'],
      ['05', '玉川温泉', 'photos/onsen-05-玉川温泉.webp', 'photos/extra-05-be84a17c57.webp'],
      ['15', '月岡温泉', 'photos/onsen-15-月岡温泉.webp', 'photos/extra-15-fb6d3456af.webp'],
    ] as const;
    expect(laterReplacements).toHaveLength(4);
    for (const [code, name, removed, promoted] of laterReplacements) {
      const photos = onsenPhotosForArea({ prefecture_code: code, name_ja: name });
      expect(photos[0]?.src, name).toBe(promoted);
      expect(photos.filter(photo => photo.src === promoted), name).toHaveLength(1);
      expect(photos.some(photo => photo.src === removed), name).toBe(false);
      expect(existsSync(resolve(process.cwd(), 'public', removed)), removed).toBe(false);
      expect(existsSync(resolve(process.cwd(), 'public', promoted)), promoted).toBe(true);
    }
    const protectedMains = [
      ['10', '草津温泉', 'photos/extra-10-8d2fcaabe0fd.webp'],
      ['17', '和倉温泉', 'photos/onsen-17-和倉温泉-audit-202612.webp'],
      ['30', '湯の峰温泉', 'photos/onsen-30-湯の峰温泉-audit-202612.webp'],
      ['42', '小浜温泉', 'photos/onsen-42-小浜温泉-audit-202612.webp'],
    ] as const;
    for (const [code, name, src] of protectedMains) {
      expect(onsenPhotosForArea({ prefecture_code: code, name_ja: name })[0]?.src, name).toBe(src);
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
