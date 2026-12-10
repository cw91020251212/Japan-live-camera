import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { normalizeExtraPhotos } from '../src/extra-photos';

const guides = JSON.parse(readFileSync(`${process.cwd()}/data/local-guides.json`, 'utf8')) as Record<string, {
  code: string; items: { category: string; title: string }[];
}>;
const title = guides['13'].items.find(item => item.category === 'athlete')!.title;
const portrait = {
  code: '13', url: '/photos/extra-13-portrait.webp', caption: '人物肖像', alt: '完整人物照片',
  role: 'portrait', guideTitle: title, author: '原作指定攝影署名',
  sourceUrl: 'https://commons.wikimedia.org/wiki/File:Portrait.jpg',
  license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attributionNote: '保留全幅；縮小並轉為 WebP，未裁切。', width: 800, height: 1200,
};

const accepted = (override: Record<string, unknown> = {}) => normalizeExtraPhotos([{ ...portrait, ...override }]);

describe('portrait-only attribution licenses', () => {
  it('preserves the exact author attribution, SA license, role, guide binding and conversion note', () => {
    const input = { ...portrait };
    expect(normalizeExtraPhotos([input])).toEqual([portrait]);
    expect(input).toEqual(portrait);
    expect(accepted({ guideTitle: ` ${title} ` })[0].guideTitle).toBe(title);
    expect(accepted({ attributionNote: '轉為 WebP，未裁切。' })[0].attributionNote).toBe('轉為 WebP，未裁切。');
    expect(accepted({ originalTitle: '  At the games.jpg  ' })[0].originalTitle).toBe('At the games.jpg');
  });

  for (const code of ['BY', 'BY-SA']) {
    it.each(['1.0', '2.0', '2.5', '3.0', '4.0'])(`accepts matching canonical CC ${code} %s for portraits`, version => {
      const license = `CC ${code} ${version}`;
      const licenseUrl = `https://creativecommons.org/licenses/${code.toLowerCase()}/${version}/`;
      expect(accepted({ license, licenseUrl })[0]).toMatchObject({ license, licenseUrl });
    });
  }

  it.each([
    ['CC BY 2.0', 'https://creativecommons.org/licenses/by/2.0/jp/'],
    ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/de/'],
    ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/igo/'],
    ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/deed.en'],
    ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/jp/deed.zh_TW'],
  ])('preserves matching ported and localized canonical deeds: %s %s', (license, licenseUrl) => {
    expect(accepted({ license, licenseUrl })[0]).toMatchObject({ license, licenseUrl });
  });

  it('accepts historical 2.1 only as the Japan port, without expanding license types or portrait roles', () => {
    for (const code of ['BY', 'BY-SA']) {
      const license = `CC ${code} 2.1`;
      const base = `https://creativecommons.org/licenses/${code.toLowerCase()}/2.1/`;
      for (const suffix of ['jp/', 'jp/deed.en', 'jp/deed.ja', 'jp/deed.zh_TW']) {
        const licenseUrl = base + suffix;
        expect(accepted({ license, licenseUrl })[0]).toMatchObject({ license, licenseUrl });
      }
      for (const suffix of ['', 'de/', 'igo/', 'deed.en', 'jp/?x=1', 'jp/#credit']) {
        expect(accepted({ license, licenseUrl: base + suffix })).toEqual([]);
      }
      const licenseUrl = base + 'jp/';
      expect(accepted({ license: `CC ${code} 2.0`, licenseUrl })).toEqual([]);
      expect(accepted({ license: `${license} JP`, licenseUrl })).toEqual([]);
      expect(accepted({ license, licenseUrl, role: undefined, guideTitle: undefined })).toEqual([]);
    }
    for (const code of ['BY-NC', 'BY-ND', 'BY-NC-SA', 'BY-NC-ND']) {
      expect(accepted({ license: `CC ${code} 2.1`, licenseUrl: `https://creativecommons.org/licenses/${code.toLowerCase()}/2.1/jp/` })).toEqual([]);
    }
  });

  it('allows both people and athlete categories from the existing raw guide in the same county', () => {
    for (const category of ['people', 'athlete']) {
      const guideTitle = guides['13'].items.find(item => item.category === category)!.title;
      expect(accepted({ guideTitle })[0].guideTitle).toBe(guideTitle);
    }
  });

  it('never expands the policy to any other existing raw guide category', () => {
    for (const [code, guide] of Object.entries(guides)) {
      for (const item of guide.items.filter(item => !['people', 'athlete'].includes(item.category))) {
        expect(accepted({ code, guideTitle: item.title }), `${code} ${item.category}: ${item.title}`).toEqual([]);
      }
    }
  });

  it.each([
    { role: undefined }, { role: 'scenery' }, { role: 'athlete' }, { role: 'Portrait' },
    { guideTitle: undefined }, { guideTitle: '' }, { guideTitle: 13 }, { guideTitle: `${title}（肖像）` },
    { guideTitle: '不存在的人物條目' }, { code: '01' },
    { guideTitle: guides['01'].items.find(item => item.category === 'athlete')!.title },
    { attributionNote: undefined }, { attributionNote: '' }, { attributionNote: '未裁切。' },
    { attributionNote: '縮小並裁切。' }, { attributionNote: 1 },
    { author: undefined }, { author: ' ' }, { sourceUrl: undefined }, { licenseUrl: undefined },
    { sourceUrl: 'javascript:alert(1)' }, { sourceUrl: 'http://example.jp/' },
    { sourceUrl: 'https://user:password@example.jp/' }, { sourceUrl: 'https://example.jp/\nunsafe' },
    { licenseUrl: 'javascript:alert(1)' }, { licenseUrl: 'https://example.jp/licenses/by-sa/4.0/' },
    { licenseUrl: 'https://creativecommons.org.evil.example/licenses/by-sa/4.0/' },
    { licenseUrl: 'http://creativecommons.org/licenses/by-sa/4.0/' },
    { licenseUrl: 'https://user@creativecommons.org/licenses/by-sa/4.0/' },
    { licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/\n' },
    { licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/?license=by' },
    { licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/#by' },
    { licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
    { licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' },
    { license: 'CC BY 4.0' }, { license: 'CC BY-SA 3.0' },
    { licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/jp/' },
    { license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/igo/' },
    { license: 'CC BY-SA 5.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/5.0/' },
    { license: 'CC BY-NC 4.0' }, { license: 'CC BY-ND 4.0' }, { license: 'CC BY-NC-SA 4.0' },
    { license: 'CC BY-NC-ND 4.0' }, { license: 'GFDL' }, { license: 'fair use' },
    { caption: '' }, { alt: '' }, { width: 0 }, { height: 2.5 },
  ])('rejects incomplete, incorrectly bound, unsafe or mismatched portraits: %j', override => {
    expect(accepted(override)).toEqual([]);
  });

  it('still rejects unbound BY and BY-SA scenery even with valid canonical license URLs', () => {
    for (const code of ['BY', 'BY-SA']) {
      expect(accepted({ role: undefined, guideTitle: undefined, attributionNote: undefined,
        license: `CC ${code} 4.0`, licenseUrl: `https://creativecommons.org/licenses/${code.toLowerCase()}/4.0/` })).toEqual([]);
    }
  });

  it('leaves the original CC0 and public-domain contract unchanged, including optional non-person guide titles', () => {
    for (const license of ['CC0 1.0', '公有領域']) {
      const legacy = { code: '13', url: '/photos/extra-13-scenery.webp', caption: '街景', alt: '街道',
        author: '原作者', sourceUrl: 'https://example.jp/source', license,
        licenseUrl: 'https://example.jp/original-license', width: 1200, height: 800 };
      expect(normalizeExtraPhotos([legacy])).toEqual([legacy]);
      expect(normalizeExtraPhotos([{ ...legacy, guideTitle: '原有非人物文章' }])).toEqual([{ ...legacy, guideTitle: '原有非人物文章' }]);
    }
  });
});
