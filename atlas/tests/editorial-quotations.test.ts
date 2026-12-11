// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const fixture = vi.hoisted(() => ({
  code: '21', title: 'ミナモ：住在清流水面的妖精', subjects: ['ミナモ'],
  paragraphs: [
    { text: '這是測試專用的原創評論文字，正式文章必須由編輯另外逐段審核可見造型與來源關係。'.repeat(4), url: 'https://www.pref.gifu.lg.jp/page/9687.html', label: '測試來源甲' },
    { text: '這是測試專用的另一段評論文字，不能拿字數門檻當成真正視覺分析或法律許可。'.repeat(4), url: 'https://www.pref.gifu.lg.jp/uploaded/attachment/476570.pdf', label: '測試來源乙' },
  ],
  sourcePage: 'https://www.pref.gifu.lg.jp/page/9687.html', workTitle: 'ミナモ測試作品標題',
  credit: '測試credit，非正式圖像', alt: 'ミナモ identity fixture（灰色測試像素，非角色圖）', caption: '測試圖像',
  author: { status: 'not-stated', publisher: '測試發布者', owner: '測試權利人' },
  // A genuine decodable synthetic PNG, not reproduced copyrighted art.
  dataUri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGNMSUlhYGBgYmBgQFAAFpgBMjMjeD8AAAAASUVORK5CYII=',
  width: 2, height: 3, reducedSha256: 'a'.repeat(64),
}));
vi.mock('virtual:editorial-quotations', () => ({ default: [fixture, { ...fixture, subjects: ['別のキャラクター'] }] }));
import { appendEditorialQuotation, getEditorialQuotations, normalizeEditorialQuotations } from '../src/editorial-quotations';
import { getLocalGuide } from '../src/local-guide-data';
import { travelAnchor } from '../src/travel-anchor';
import { appendOfficialGuideMedia } from '../src/official-guide-media';

function story() {
  const article = document.createElement('article'); article.id = travelAnchor('guide', fixture.title);
  article.setAttribute('aria-label', fixture.title);
  const p = document.createElement('p'); p.className = 'lg-item-text'; p.textContent = '保留的原故事'; article.append(p); return article;
}
describe('tightly scoped editorial quotation', () => {
  it('binds the actual canonical mascot identity, not an unrelated character or topical tag', () => {
    expect(getLocalGuide('21')!.items.filter(i => i.category === 'mascot' && i.title === fixture.title)).toHaveLength(1);
    expect(getEditorialQuotations('21')).toHaveLength(1);
    expect(getEditorialQuotations('48')).toEqual([]);
    for (const patch of [{ subjects: ['ふれあちゃん'] }, { code: '08' }, { title: 'ミナモ：別記事' }, { alt: '無関係なtexture' }, { width: 320 }, { reducedSha256: 'b'.repeat(64) }, { credit: 'CC0' }]) {
      expect(normalizeEditorialQuotations([{ ...fixture, ...patch }])).toEqual([]);
    }
  });
  it('renders one actual bounded full PNG beside separately cited criticism inside the original story', () => {
    const article = story(); expect(appendEditorialQuotation(article, '21', fixture.title, 'mascot')).toBe(true);
    const image = article.querySelector('img')!;
    expect(image.getAttribute('src')).toBe(fixture.dataUri); expect(image.width).toBe(2); expect(image.height).toBe(3);
    expect(image.style.maxWidth).toBe('2px'); expect(image.closest('a')).toBeNull();
    expect(article.querySelector('.lg-item-text')!.textContent).toBe('保留的原故事');
    expect(article.querySelectorAll('.lg-design-analysis a')).toHaveLength(2);
    expect(article.querySelector('.lg-design-analysis')!.nextElementSibling).toBe(image.closest('figure'));
    expect(article.textContent).toContain('圖像引述：'); expect(article.textContent).toContain('原圖未署繪者名');
    expect(article.querySelector('figcaption')!.textContent).toContain(fixture.credit);
    expect(appendEditorialQuotation(article, '21', fixture.title, 'mascot')).toBe(false);
    expect(article.querySelectorAll('img')).toHaveLength(1);
  });
  it('never duplicates an ArticlePhoto or native static embed and suppresses unused image-dependent secondary text', () => {
    for (const className of ['pf-article-photo', 'lg-mascot-static-embed']) {
      const article = story(); const figure = document.createElement('figure'); figure.className = className;
      figure.append(document.createElement('img')); article.append(figure);
      expect(appendEditorialQuotation(article, '21', fixture.title, 'mascot')).toBe(false);
      expect(article.querySelector('.lg-design-analysis')).toBeNull(); expect(article.querySelectorAll('img')).toHaveLength(1);
    }
  });
  it('rejects navigation containers, wrong story IDs and non-mascot articles', () => {
    const wrong = story(); wrong.id = 'preview'; expect(appendEditorialQuotation(wrong, '21', fixture.title, 'mascot')).toBe(false);
    expect(appendEditorialQuotation(document.createElement('nav'), '21', fixture.title, 'mascot')).toBe(false);
    expect(appendEditorialQuotation(story(), '21', fixture.title, 'food')).toBe(false);
  });
  it('removes failed image-dependent added criticism and preserves original story plus old closed optional video', () => {
    const article = story(); const fallback = vi.fn(); appendOfficialGuideMedia(article, '21', fixture.title, 'mascot');
    appendEditorialQuotation(article, '21', fixture.title, 'mascot', fallback);
    article.querySelector('.lg-design-quotation img')!.dispatchEvent(new Event('error'));
    expect(article.querySelector('.lg-design-criticism')).toBeNull(); expect(fallback).toHaveBeenCalledOnce();
    expect(article.querySelector('.lg-item-text')!.textContent).toBe('保留的原故事');
    expect(article.querySelector<HTMLDetailsElement>('.lg-official-media-supplement')!.open).toBe(false);
    const preview = article.querySelector<HTMLButtonElement>('.lg-official-media-load')!;
    expect(preview.querySelector('img')?.alt).toContain('非即時');
    expect(article.querySelector('iframe')).toBeNull();
    preview.click();
    expect(article.querySelector('iframe')).not.toBeNull();
  });
  it('keeps all 47 original IDs and has no quotation assets or public navigation import', () => {
    const guides = JSON.parse(readFileSync('data/local-guides.json', 'utf8')); expect(Object.keys(guides)).toHaveLength(47);
    expect(JSON.parse(readFileSync('data/editorial-quotations.json', 'utf8')).map((q: any) => q.code)).toEqual(['05', '07', '08', '12', '14', '21', '24', '33', '34', '35', '37', '40', '43', '46', '47']);
    const css = readFileSync('src/editorial-quotations.css', 'utf8');
    expect(css).toContain('object-fit: contain'); expect(css).toContain('height: auto'); expect(css).not.toContain('object-fit: cover');
    for (const file of ['src/prefecture-directory.ts', 'src/main.ts']) expect(readFileSync(file, 'utf8')).not.toContain('editorial-quotations');
  });
});
