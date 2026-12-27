// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const fixture = vi.hoisted(() => {
  const make = (kind: 'guide' | 'sight', title: string, slug: string) => ({
    code: '01', kind, title,
    photo: { url: `/photos/article-01-${slug}.webp`, caption: '模擬圖卡，並非實際原作', alt: '測試用圖片', author: '測試作者',
      sourceUrl: `https://example.org/original/${slug}`, license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', width: 800, height: 600 },
    rights: { basis: 'open', evidence: '測試用授權證據；不匯入正式資料。', termsUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  });
  return { guide: make('guide', '小樽運河', 'guide-fixture'), sight: make('sight', '五稜郭塔', 'sight-fixture') };
});
vi.mock('../data/article-photos.json?raw', () => ({ default: JSON.stringify([fixture.guide, fixture.sight]) }));
import * as articlePhotos from '../src/article-photos';
import { normalizeExtraPhotos } from '../src/extra-photos';
import { getLocalGuide } from '../src/local-guide-data';
import { renderLocalGuide } from '../src/local-guide';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import { bindGuideInlinePhotos } from '../src/guide-inline-photos';

function copy(): any { return structuredClone(fixture.guide); }
function mascot(): any {
  const item = copy();
  item.code = '10'; item.title = 'ぐんまちゃん：群馬縣宣傳部長'; item.photo.url = '/photos/article-10-mascot-fixture.png';
  item.rights.characterRightsUrl = 'https://example.org/character/permission';
  item.rights.characterCredit = '權利人：測試權利人；許可範圍：本測試網站原圖展示；署名：測試角色署名';
  return item;
}
function sightPage(): HTMLElement {
  const page = document.createElement('main');
  const entry = document.createElement('article'); entry.className = 'pf-sight';
  entry.id = travelAnchor('sight', fixture.sight.title); entry.setAttribute('aria-label', fixture.sight.title);
  const description = document.createElement('p'); description.className = 'pf-sight-description'; description.textContent = '原景點正文';
  entry.append(description); page.append(entry); return page;
}
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); window.history.replaceState({}, '', '/'); });

describe('article-only reviewed original photos', () => {
  it('returns independent nested fixture records', () => {
    expect(articlePhotos.getArticlePhotos('01')).toHaveLength(2);
    const records = articlePhotos.getArticlePhotos('01'); records[0].rights.termsUrl = 'https://changed.example/'; records[0].photo.author = 'changed';
    expect(articlePhotos.getArticlePhotos('01')[0]).toMatchObject({ rights: { termsUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' }, photo: { author: '測試作者' } });
    expect(articlePhotos.getArticlePhotos('48')).toEqual([]);
  });
  it('checks actual raw guide/sight targets, counties and exact categories', () => {
    expect(articlePhotos.normalizeArticlePhotos([copy(), fixture.sight])).toHaveLength(2);
    for (const change of [
      (x: any) => x.code = '02', (x: any) => x.title = '小樽運河附近', (x: any) => x.kind = 'sight',
      (x: any) => { x.code = '13'; x.title = '葛飾北齋的畫室'; x.photo.url = '/photos/article-13-person.png'; },
      (x: any) => { x.code = '10'; x.title = '上野由岐子：高崎站的金色郵筒'; x.photo.url = '/photos/article-10-athlete.jpg'; },
      (x: any) => x.role = 'portrait', (x: any) => x.photo.role = 'portrait', (x: any) => x.status = 'candidate',
    ]) { const x = copy(); change(x); expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]); }
  });
  it('accepts evidence-free copies only when their exact photo is registered from static source data', () => {
    const registered = copy(); delete registered.rights.evidence;
    expect(articlePhotos.normalizeArticlePhotos([registered])).toHaveLength(1);
    const unknown = copy(); delete unknown.rights.evidence; unknown.photo.caption += ' 未核准變更';
    expect(articlePhotos.normalizeArticlePhotos([unknown])).toEqual([]);
  });
  it('rejects external/traversal/foreign-county images and unsafe source links', () => {
    for (const url of ['https://example.org/photo.jpg', '//example.org/photo.jpg', '/photos/article-02-wrong.webp', '/photos/article-01-../a.webp', '/photos/article-01-test.webp\n', '/photos/extra-test.webp']) {
      const x = copy(); x.photo.url = url; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    }
    for (const key of ['sourceUrl', 'licenseUrl']) {
      for (const url of ['javascript:alert(1)', 'http://example.org/', 'https://user:password@example.org/', 'https://example.org/\\evil', 'https://example.org/\n']) {
        const x = copy(); x.photo[key] = url; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
      }
    }
    const x = copy(); x.rights.termsUrl = 'http://example.org/terms'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
  });
  it('pairs open and attribution licenses without relaxing the legacy pipeline', () => {
    const x = copy(); x.rights.basis = 'attribution'; x.photo.license = 'CC BY-SA 4.0'; x.photo.licenseUrl = 'https://creativecommons.org/licenses/by-sa/4.0/';
    expect(articlePhotos.normalizeArticlePhotos([x])).toHaveLength(1);
    x.photo.licenseUrl = 'https://creativecommons.org/licenses/by/4.0/'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.licenseUrl = 'https://creativecommons.org/licenses/by-sa/3.0/'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.rights.basis = 'open'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.license = 'CC0 1.0'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.license = '公有領域'; x.photo.licenseUrl = 'https://creativecommons.org/publicdomain/mark/1.0/'; expect(articlePhotos.normalizeArticlePhotos([x])).toHaveLength(1);
    expect(normalizeExtraPhotos([{ ...fixture.guide.photo, code: '01' }])).toEqual([]);
    expect(normalizeExtraPhotos([{ ...fixture.guide.photo, code: '01', url: '/photos/extra-fixture.webp', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' }])).toEqual([]);
  });
  it('accepts accurate CC BY and BY-SA 2.1 labels only with Japan deeds', () => {
    for (const code of ['BY', 'BY-SA']) {
      const x = copy(); x.rights.basis = 'attribution'; x.photo.license = `CC ${code} 2.1`;
      const base = `https://creativecommons.org/licenses/${code.toLowerCase()}/2.1/`;
      for (const suffix of ['jp/', 'jp/deed.en', 'jp/deed.ja', 'jp/deed.zh_TW']) {
        x.photo.licenseUrl = base + suffix;
        expect(articlePhotos.normalizeArticlePhotos([x])[0]?.photo).toMatchObject({ license: x.photo.license, licenseUrl: x.photo.licenseUrl });
      }
      for (const suffix of ['', 'de/', 'igo/', 'deed.en', 'jp/?x=1', 'jp/#credit']) {
        x.photo.licenseUrl = base + suffix; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
      }
      x.photo.licenseUrl = base + 'jp/'; x.photo.license = `CC ${code} 2.0`;
      expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
      x.photo.license = `CC ${code} 2.1 JP`; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    }
    for (const code of ['BY-NC', 'BY-ND', 'BY-NC-SA', 'BY-NC-ND']) {
      const x = copy(); x.rights.basis = 'attribution'; x.photo.license = `CC ${code} 2.1`;
      x.photo.licenseUrl = `https://creativecommons.org/licenses/${code.toLowerCase()}/2.1/jp/`;
      expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    }
  });
  it('requires verified official grants, specific terms and evidence, not a host name', () => {
    const x = copy(); x.rights.basis = 'official'; x.photo.sourceUrl = 'https://www.pref.example.org/original/photo';
    expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.license = '官方原圖展示許可'; x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/photo/permission';
    expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.rights.grantVerified = true; expect(articlePhotos.normalizeArticlePhotos([x])).toHaveLength(1);
    x.rights.evidence = ''; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.rights.evidence = '具體模擬許可'; x.photo.license = 'CC BY 4.0'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.license = '官方原圖展示許可'; x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/#terms'; expect(articlePhotos.normalizeArticlePhotos([x])).toHaveLength(1);
    x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/#unrelated'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
  });
  it('requires independent mascot owner, scope and credit for every basis', () => {
    for (const basis of ['open', 'attribution', 'official']) {
      const x = mascot(); x.rights.basis = basis;
      if (basis === 'attribution') { x.photo.license = 'CC BY 4.0'; x.photo.licenseUrl = 'https://creativecommons.org/licenses/by/4.0/'; }
      if (basis === 'official') { x.photo.license = '官方原圖展示許可'; x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/photo/permission'; x.rights.grantVerified = true; }
      expect(articlePhotos.normalizeArticlePhotos([x])).toHaveLength(1);
      for (const key of ['characterRightsUrl', 'characterCredit']) { const invalid = structuredClone(x); delete invalid.rights[key]; expect(articlePhotos.normalizeArticlePhotos([invalid])).toEqual([]); }
      x.rights.characterCredit = '只有角色名字'; expect(articlePhotos.normalizeArticlePhotos([x])).toEqual([]);
    }
  });
  it('deduplicates targets, files and original works', () => {
    const x = copy(); const other = structuredClone(fixture.sight);
    expect(articlePhotos.normalizeArticlePhotos([x, x])).toHaveLength(1);
    other.photo.sourceUrl = x.photo.sourceUrl; expect(articlePhotos.normalizeArticlePhotos([x, other])).toHaveLength(1);
    const second = copy(); second.photo.url = '/photos/article-01-second.webp'; second.photo.sourceUrl = 'https://example.org/second';
    expect(articlePhotos.normalizeArticlePhotos([x, second])).toHaveLength(1);
    const existing = JSON.parse(readFileSync('data/extra-photos.json', 'utf8'))[0];
    const reimport = copy(); reimport.photo.sourceUrl = existing.sourceUrl;
    expect(articlePhotos.normalizeArticlePhotos([reimport])).toEqual([]);
  });
  it('renders the guide once immediately after its story, never into a gallery or portrait role', () => {
    const pref = PREFECTURES.find(p => p.code === '01')!;
    const page = renderLocalGuide(pref, getLocalGuide('01')!)!;
    const entry = page.querySelector<HTMLElement>(`#${travelAnchor('guide', fixture.guide.title)}`)!;
    const figure = entry.querySelector('.pf-article-photo')!;
    expect(entry.querySelector('.lg-item-text')?.nextElementSibling).toBe(figure);
    articlePhotos.appendGuideArticlePhoto(entry, '01', fixture.guide.title, 'walk', [fixture.guide]);
    expect(page.querySelectorAll(`img[src="${fixture.guide.photo.url}"]`)).toHaveLength(1);
    expect(page.querySelector('.pf-extra-gallery')).toBeNull(); expect(figure.querySelector('img')?.className).toBe('lg-inline-image');
    const wrong = entry.cloneNode(true) as HTMLElement; wrong.querySelector('.pf-article-photo')!.remove();
    articlePhotos.appendGuideArticlePhoto(wrong, '01', fixture.guide.title, 'mascot', [fixture.guide]);
    expect(wrong.querySelector('.pf-article-photo img')).toBeNull();
    expect(wrong.querySelector('.pf-sight-video-thumbnail')).not.toBeNull();
  });
  it('mounts sight photos independently, skips existing photos and remains idempotent without guides', () => {
    const page = sightPage(); document.body.append(page);
    const dispose = bindGuideInlinePhotos(page, '01', []);
    expect(page.querySelector('.pf-sight-description')?.nextElementSibling).toBe(page.querySelector('.pf-sight-photo'));
    bindGuideInlinePhotos(page, '01', []); expect(page.querySelectorAll('img')).toHaveLength(1); dispose();
    const existing = sightPage(); const figure = document.createElement('figure'); figure.className = 'pf-sight-photo'; existing.firstElementChild!.append(figure);
    articlePhotos.bindSightArticlePhotos(existing, '01', [fixture.sight]); expect(existing.querySelectorAll('figure')).toHaveLength(1); expect(existing.querySelector('img')).toBeNull();
    const wrong = sightPage(); wrong.firstElementChild!.id = 'wrong'; articlePhotos.bindSightArticlePhotos(wrong, '01', [fixture.sight]); expect(wrong.querySelector('img')).toBeNull();
    const duplicate = sightPage(); const image = document.createElement('img'); image.src = fixture.sight.photo.url; duplicate.append(image);
    articlePhotos.bindSightArticlePhotos(duplicate, '01', [fixture.sight]); expect(duplicate.querySelectorAll('img')).toHaveLength(1);
  });
  it('does not invent a credit line when the source has not furnished one', () => {
    const normalized = articlePhotos.normalizeArticlePhotos([copy()])[0];
    expect(articlePhotos.createArticlePhoto(normalized).querySelector('.pf-article-creditline')).toBeNull();
    const central = document.createElement('li'); articlePhotos.appendArticleRightsCredits(central, normalized);
    expect(central.querySelector('.pf-article-creditline')).toBeNull();
    expect(normalized.rights).not.toHaveProperty('evidence');
  });
  it('shows furnished official credit once beside the image, keeps full disclosures, and hides editor evidence everywhere', async () => {
    const x = mascot(); x.photo.media = 'illustration'; x.photo.attributionNote = '原圖無改動，保留原字樣。'; x.photo.originalTitle = '模擬原作名稱';
    x.rights.basis = 'official'; x.rights.grantVerified = true; x.rights.creditLine = '測試官方原字樣署名';
    x.rights.evidence = 'HTTP 403；編輯原始引文；/tmp/private-review/source-notes.txt';
    x.photo.license = '官方原圖展示許可'; x.photo.licenseUrl = x.rights.termsUrl = 'https://example.org/photo/permission';
    const normalized = articlePhotos.normalizeArticlePhotos([x])[0]; const figure = articlePhotos.createArticlePhoto(normalized);
    expect(normalized.rights).not.toHaveProperty('evidence');
    expect(figure.querySelector('details')?.open).toBe(false); expect(figure.querySelector('summary')?.textContent).toBe('圖片出處');
    expect(figure.querySelector('.pf-extra-author')?.textContent).toBe(`作者：${x.photo.author}`);
    expect(figure.textContent).toContain(x.rights.characterCredit); expect(figure.textContent).toContain(x.photo.attributionNote);
    expect(figure.textContent).toContain(x.rights.creditLine); expect(figure.textContent).not.toContain('CC0');
    const credit = figure.querySelector('.pf-article-creditline')!;
    expect(credit.tagName).toBe('P'); expect(credit.parentElement?.tagName).toBe('FIGCAPTION');
    expect(credit.closest('details')).toBeNull(); expect(credit.textContent).toBe(x.rights.creditLine);
    expect(figure.querySelectorAll('.pf-article-creditline')).toHaveLength(1);
    expect(figure.textContent?.split(x.rights.creditLine)).toHaveLength(2);
    expect(figure.querySelector('details')?.textContent).not.toContain(x.rights.creditLine);
    expect(figure.querySelector<HTMLAnchorElement>('.pf-extra-source')?.href).toBe(x.photo.sourceUrl);
    expect(figure.querySelector<HTMLAnchorElement>('.pf-extra-license')?.href).toBe(x.photo.licenseUrl);
    for (const privateNote of [x.rights.evidence, 'HTTP 403', '/tmp/private-review/source-notes.txt', '編輯原始引文']) expect(figure.outerHTML).not.toContain(privateNote);
    figure.querySelector('details')!.open = true;
    expect(figure.querySelector('details')?.textContent).not.toContain(x.rights.evidence);
    expect(figure.querySelector('img')?.getAttribute('src')).toBe(x.photo.url);
    vi.spyOn(articlePhotos, 'getArticlePhotos').mockImplementation(code => code === '10' ? [normalized] : []);
    document.body.innerHTML = '<details id="credit-prefectures"><summary>出處</summary><ul id="prefecture-photo-credits"></ul></details>';
    await import('../src/photo-credits'); const disclosure = document.querySelector('details')!; disclosure.open = true; disclosure.dispatchEvent(new Event('toggle'));
    await vi.waitFor(() => expect(document.querySelector('.pf-article-character-credit')?.textContent).toContain(x.rights.characterCredit));
    const li = document.querySelector('.pf-article-character-credit')!.closest('li')!;
    expect(li.textContent).toContain(x.photo.author); expect(li.textContent).toContain(x.photo.originalTitle); expect(li.textContent).toContain(x.photo.attributionNote);
    expect(li.textContent).toContain(x.rights.creditLine);
    expect(li.querySelectorAll('.pf-article-creditline')).toHaveLength(1);
    expect(li.textContent?.split(x.rights.creditLine)).toHaveLength(2);
    for (const privateNote of [x.rights.evidence, 'HTTP 403', '/tmp/private-review/source-notes.txt', '編輯原始引文']) expect(document.body.outerHTML).not.toContain(privateNote);
    expect(li.querySelector<HTMLAnchorElement>('.pf-article-character-credit a')?.href).toBe(x.rights.characterRightsUrl);
    expect(li.querySelector<HTMLAnchorElement>('.pf-article-rights a')?.href).toBe(x.rights.termsUrl);
  });
});
