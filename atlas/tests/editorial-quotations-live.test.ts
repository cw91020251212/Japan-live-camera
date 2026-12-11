// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareEditorialQuotations } from '../scripts/editorial-quotations-plugin';
import { createLocalGuide } from '../src/local-guide';
import { getLocalGuide } from '../src/local-guide-data';
import { getEditorialQuotations } from '../src/editorial-quotations';
import { OFFICIAL_GUIDE_MEDIA } from '../src/official-guide-media';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
const codes = ['05', '07', '08', '12', '14', '21', '24', '33', '34', '35', '37', '40', '43', '46', '47'];
const rows = JSON.parse(readFileSync('data/editorial-quotations.json', 'utf8'));

describe('fifteen actual case-reviewed native design quotations', () => {
  it('hydrates all actual full reduced works offline without originals, Python or temp evidence', () => {
    const stage = mkdtempSync(join(tmpdir(), 'quotation-offline-'));
    try {
      mkdirSync(join(stage, 'data'));
      writeFileSync(join(stage, 'data/local-guides.json'), readFileSync('data/local-guides.json'));
      writeFileSync(join(stage, 'data/editorial-quotations.json'), JSON.stringify(rows));
      expect(prepareEditorialQuotations(stage).map(r => r.code)).toEqual(codes);
      const altered = structuredClone(rows); altered[0].inlineImage.dataUri = altered[0].inlineImage.dataUri.replace('iVBOR', 'aVBOR');
      writeFileSync(join(stage, 'data/editorial-quotations.json'), JSON.stringify(altered));
      expect(() => prepareEditorialQuotations(stage)).toThrow(/SHA|PNG/);
      const alteredText = structuredClone(rows); alteredText[0].paragraphs[0].text += 'changed';
      writeFileSync(join(stage, 'data/editorial-quotations.json'), JSON.stringify(alteredText));
      expect(() => prepareEditorialQuotations(stage)).toThrow(/binding SHA/);
    } finally { rmSync(stage, { recursive: true, force: true }); }
  });
  it.each(codes)('%s displays its genuine reviewed identity once in the exact original story, not navigation', code => {
    const pref = PREFECTURES.find(p => p.code === code)!;
    const native = getLocalGuide(code)!.items.find(i => i.category === 'mascot')!;
    const guide = createLocalGuide(pref)!;
    const stories = guide.querySelectorAll<HTMLElement>(`article[data-mascot-story]`);
    expect(stories).toHaveLength(1);
    const article = stories[0]; expect(article.id).toBe(travelAnchor('guide', native.title));
    expect(article.querySelector('.lg-item-text')!.textContent).toBe(native.text);
    const quote = getEditorialQuotations(code)[0]; expect(quote).toBeDefined();
    const image = article.querySelector<HTMLImageElement>('.lg-design-quotation img')!;
    expect(image).not.toBeNull(); expect(image.alt).toBe(quote.alt);
    expect(quote.subjects.every(s => native.title.includes(s) && image.alt.includes(s))).toBe(true);
    expect(image.getAttribute('src')).toBe(quote.dataUri);
    expect(Math.max(image.width, image.height)).toBeLessThanOrEqual(320);
    const officialVideo = OFFICIAL_GUIDE_MEDIA.find(media => media.code === code && media.articleTitle === native.title);
    expect(article.querySelectorAll('img')).toHaveLength(1 + Number(Boolean(officialVideo)));
    expect(article.querySelectorAll('.lg-official-media-load img')).toHaveLength(Number(Boolean(officialVideo)));
    expect(article.querySelector('iframe')).toBeNull();
    expect(article.querySelectorAll('.lg-design-analysis')).toHaveLength(quote.paragraphs.length);
    expect(article.querySelectorAll('.lg-design-analysis a').length).toBeGreaterThanOrEqual(2);
    expect(article.querySelector('.lg-mascot-image-fallback')).toBeNull();
    expect(guide.querySelectorAll('.lg-design-quotation img')).toHaveLength(1);
    expect(article.querySelector('figcaption')!.textContent).toContain('圖像引述：');
    expect(article.querySelector('figcaption')!.textContent).not.toMatch(/CC0|法定引用|使用許諾|公平處理|全球|獲批素材/);
    image.dispatchEvent(new Event('error'));
    expect(article.querySelector('.lg-design-criticism')).toBeNull();
    expect(article.querySelector('.lg-item-text')!.textContent).toBe(native.text);
    const video = article.querySelector<HTMLDetailsElement>('.lg-official-media-supplement');
    if (video) expect(video.open).toBe(false);
  });
  it('does not claim absent family members or install quoted figure routes/assets', () => {
    expect(getEditorialQuotations('33')[0].subjects).toEqual(['うらっち']);
    expect(getEditorialQuotations('46')[0].subjects).toEqual(['ぐりぶー']);
    expect(getEditorialQuotations('47')[0].subjects).toEqual(['花笠マハエ']);
    expect(getEditorialQuotations('10')).toEqual([]); expect(getEditorialQuotations('44')).toEqual([]);
    for (const q of rows) {
      expect(q.localFile).toBeUndefined(); expect(q.inlineImage.dataUri).toMatch(/^data:image\/png;base64,/);
      expect(q.rationale.publisherAcceptance.JP).toBe(true); expect(q.rationale.publisherAcceptance.HK).toBe(true);
    }
  });
});
