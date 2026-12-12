import {describe, expect, it} from 'vitest';
import {existsSync} from 'node:fs';
import {CASTLES, CASTLE_GROUP_LABELS, CASTLE_RELATION_LABELS} from '../src/castle-data';
import {pagesRoutes} from '../scripts/pages-plugin';
import {buildSocialPage} from '../scripts/social-preview';

describe('日本名城專題資料', () => {
  it('收錄 16 座不同城址，且每座有位置、史料與人物關係', () => {
    expect(CASTLES).toHaveLength(16);
    expect(new Set(CASTLES.map(castle => castle.id)).size).toBe(16);
    for (const castle of CASTLES) {
      expect(castle.name.length).toBeGreaterThan(1);
      expect(castle.coordinates).toHaveLength(2);
      expect(castle.sources.length).toBeGreaterThanOrEqual(2);
      expect(castle.figures.length).toBeGreaterThan(0);
      expect(CASTLE_GROUP_LABELS[castle.group]).toBeTruthy();
      for (const person of castle.figures) expect(CASTLE_RELATION_LABELS[person.kind]).toBeTruthy();
    }
  });

  it('所有照片資產均存在，並附原作頁及可查授權', () => {
    for (const castle of CASTLES) {
      expect(existsSync(`public${castle.photo.src}`), castle.name).toBe(true);
      expect(castle.photo.sourceUrl).toMatch(/^https:\/\//);
      expect(castle.photo.licenseUrl).toMatch(/^https:\/\//);
      expect(castle.photo.author.length).toBeGreaterThan(0);
    }
  });

  it('正確記載松江城堀尾吉晴為忠晴祖父及後見人', () => {
    const matsue = CASTLES.find(castle => castle.id === 'matsue')!;
    const horio = matsue.figures.find(figure => figure.name === '堀尾吉晴・忠晴')!;
    expect(horio.relationship).toContain('祖父');
    expect(horio.relationship).toContain('後見人');
    expect(horio.relationship).not.toContain('父子');
    expect(matsue.history.join(' ')).toContain('孫子忠晴');
  });

  it('包含可直接開啟的 castles Pages 深層路由與專屬分享 metadata', () => {
    expect(pagesRoutes()).toContain('castles');
    const html = buildSocialPage('<html><head><title>old</title><meta name="description" content="old"/></head></html>', 'castles', 'https://cw91020251212.github.io/Japan-live-camera/atlas/');
    expect(html).toContain('<title>日本名城｜天守、古城與居城人物｜日本在望</title>');
    expect(html).toContain('href="https://cw91020251212.github.io/Japan-live-camera/atlas/castles/"');
  });
});
