// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { PREFECTURES } from '../src/regions';
import { getLocalGuide } from '../src/local-guide-data';
import { mountPrefecture } from '../src/prefecture-page';
import { bindHistoryArticles, getHistoryArticles, type HistoryArticle } from '../src/history-articles';
import { travelAnchor } from '../src/travel-anchor';
import { bindTravelTargets, findTravelTarget } from '../src/travel-target';

let root: HTMLElement;
beforeEach(() => { root = document.createElement('main'); document.body.append(root); });
afterEach(() => { bindTravelTargets(root, null); root.remove(); });
function mount(code: string, synthetic = false): HTMLElement {
  window.history.replaceState({}, '', `/places/${code}/`);
  mountPrefecture(root, { cameras: [], doors: [] }, PREFECTURES.find(p => p.code === code)!);
  const page = root.querySelector<HTMLElement>('.pf-page')!;
  if (synthetic) page.querySelectorAll('.history-article-detail, .history-gateway, .history-photo-reference').forEach(node => node.remove());
  return page;
}
function sample(overrides: Partial<HistoryArticle> = {}): HistoryArticle {
  return { key: 'history-test', code: '02', kind: 'guide', title: '三內丸山遺跡', heading: '聚落的生活痕跡',
    paragraphs: ['測試用延伸內容：從發掘出的住居與墓葬閱讀聚落生活。'],
    sources: [{ sourceLabel: '測試史料', url: 'https://example.org/history-evidence' }], archaeology: true, ...overrides };
}
function assertReadable(entry: HTMLElement) {
  expect(entry.closest('[hidden]')).toBeNull();
  for (let parent = entry.parentElement; parent; parent = parent.parentElement) {
    if (parent.tagName === 'DETAILS') expect((parent as HTMLDetailsElement).open).toBe(true);
  }
}

describe('history belongs to the exact existing native article', () => {
  it.each(['02', '11', '45'])('labels archaeology correctly without removing %s old guide IDs or types', code => {
    const page = mount(code);
    for (const item of getLocalGuide(code)!.items) {
      const entry = findTravelTarget(page, `#${travelAnchor('guide', item.title)}`)!;
      expect(entry).not.toBeNull(); expect(entry.getAttribute('aria-label')).toBe(item.title); assertReadable(entry);
    }
    const archaeology = page.querySelector<HTMLElement>('[data-archaeology="true"]')!;
    expect(archaeology.querySelector('.history-site-label')?.textContent).toContain('考古遺跡');
    expect(archaeology.closest('details')?.querySelector('.lg-category-label')?.textContent).not.toMatch(/^城郭古蹟/);
    expect(getLocalGuide(code)!.items.some(i => i.category === 'castle')).toBe(true);
  });

  it('adds readable paragraphs and compact citations once, preserving old Japanese readings and gallery', () => {
    const page = mount('02', true); const id = travelAnchor('guide', '三內丸山遺跡');
    const entry = findTravelTarget(page, `#${id}`)!;
    const oldReadings = Array.from(entry.querySelectorAll('[lang="ja"]'), n => n.outerHTML);
    const gallery = page.querySelector('.pf-extra-gallery')?.outerHTML;
    const base = entry.querySelector('.lg-item-text')!.textContent!;
    const record = sample({ paragraphs: [base, '獨立的延伸歷史段落。', '獨立的延伸歷史段落。'] });
    bindHistoryArticles(page, '02', [record]); bindHistoryArticles(page, '02', [record]);
    expect(page.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(entry.querySelectorAll('[data-history-key="history-test"]')).toHaveLength(1);
    expect(entry.querySelectorAll('.history-paragraph')).toHaveLength(1);
    expect(entry.querySelector('.history-citation')?.getAttribute('href')).toBe('https://example.org/history-evidence');
    expect(Array.from(entry.querySelectorAll('[lang="ja"]'), n => n.outerHTML)).toEqual(oldReadings);
    expect(page.querySelector('.pf-extra-gallery')?.outerHTML).toBe(gallery); assertReadable(entry);
  });

  it('never falls back to a similarly named article or unsafe citation', () => {
    const page = mount('02', true);
    bindHistoryArticles(page, '02', [sample({ title: '三內丸山', sources: [{ sourceLabel: 'bad', url: 'javascript:alert(1)' }] })]);
    expect(page.querySelector('[data-history-key="history-test"]')).toBeNull();
    bindHistoryArticles(page, '02', [sample({ sources: [{ sourceLabel: 'bad', url: 'https://user:pass@example.org/' }] })]);
    expect(page.querySelector('.history-citation')).toBeNull();
  });

  it('mounts a genuinely distinct licensed image immediately inside a sight and keeps the old photograph', () => {
    const page = mount('09', true); const entry = findTravelTarget(page, `#${travelAnchor('sight', '日光東照宮')}`)!;
    const oldPhotos = Array.from(entry.querySelectorAll('img'), img => img.getAttribute('src'));
    const record = sample({ code: '09', kind: 'sight', title: '日光東照宮', archaeology: false,
      photos: [{ distinct: true, article: { code: '09', kind: 'sight', title: '日光東照宮',
        photo: { url: '/photos/article-09-historytest.jpg', caption: '測試用建築細節。', alt: '測試用神社建築細節', author: 'Fixture photographer', width: 1200, height: 800,
          sourceUrl: 'https://example.org/fixture-original', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
        rights: { basis: 'attribution', evidence: 'Synthetic test fixture; not a published photo.', termsUrl: 'https://creativecommons.org/licenses/by/4.0/' } } }] });
    bindHistoryArticles(page, '09', [record]); bindHistoryArticles(page, '09', [record]);
    const image = entry.querySelector<HTMLImageElement>('img[src="/photos/article-09-historytest.jpg"]');
    expect(image).not.toBeNull(); expect(page.querySelectorAll('img[src="/photos/article-09-historytest.jpg"]')).toHaveLength(1);
    expect(image!.closest('.pf-extra-gallery, .pf-hero')).toBeNull();
    expect(entry.querySelector('[data-history-photo] .pf-extra-license')?.getAttribute('href')).toBe('https://creativecommons.org/licenses/by/4.0/');
    for (const src of oldPhotos) expect(Array.from(entry.querySelectorAll('img'), img => img.getAttribute('src'))).toContain(src);
    assertReadable(entry);
  });

  it('moves the original gallery figure intact, retaining caption anchors, credits and reciprocal links', () => {
    const page = mount('02', true); const entry = findTravelTarget(page, `#${travelAnchor('guide', '三內丸山遺跡')}`)!;
    const figure = document.createElement('figure');
    figure.innerHTML = `<img src="/photos/fixture-reconstruction.webp" alt="復原六柱建築"><figcaption id="fixture-photo-anchor">現代復原展示 <a href="https://example.org/original">原作</a><a href="#${entry.id}">返回文章</a></figcaption>`;
    page.querySelector('.pf-extra-gallery')!.append(figure);
    const caption = figure.querySelector('figcaption')!; const credits = caption.innerHTML;
    bindHistoryArticles(page, '02', [sample({ existingPhotoUrls: ['/photos/fixture-reconstruction.webp'] })]);
    expect(entry.querySelector('figure')).toBe(figure);
    expect(figure.querySelector('figcaption')).toBe(caption); expect(caption.id).toBe('fixture-photo-anchor');
    expect(caption.innerHTML).toBe(credits); expect(figure.classList.contains('lg-inline-photo')).toBe(true);
    expect(page.querySelectorAll('img[src="/photos/fixture-reconstruction.webp"]')).toHaveLength(1);
    expect(entry.querySelector('.history-photo-link')).toBeNull(); assertReadable(entry);
  });

  it('does not steal the separately owned Ise inner-shrine bridge photograph', () => {
    const page = mount('24', true);
    const sight = findTravelTarget(page, `#${travelAnchor('sight', '伊勢神宮內宮')}`)!;
    const figure = sight.querySelector('figure')!; const original = figure.outerHTML;
    bindHistoryArticles(page, '24', [sample({ code: '24', title: '伊勢神宮', archaeology: false,
      existingPhotoUrls: ['/photos/article-24-05f93e78ac8a.webp'] })]);
    expect(sight.querySelector('figure')).toBe(figure); expect(figure.outerHTML).toBe(original);
    const guide = findTravelTarget(page, `#${travelAnchor('guide', '伊勢神宮')}`)!;
    expect(guide.querySelector('img[src="/photos/article-24-05f93e78ac8a.webp"]')).toBeNull();
  });

  it('links Yamanashi to the one Shizuoka canonical summit detail, without copying the history body', () => {
    const page = mount('19', true);
    const record = sample({ key: 'fuji-test', code: '22', title: '富士山頂：淺間大社的土地與信仰',
      related: [{ code: '19', kind: 'guide', title: '精進湖子抱富士', text: '從湖畔望富士，延伸閱讀山頂土地沿革。', label: '富士山頂詳文' }] });
    bindHistoryArticles(page, '19', [record]); bindHistoryArticles(page, '19', [record]);
    const entry = findTravelTarget(page, `#${travelAnchor('guide', '精進湖子抱富士')}`)!;
    const a = entry.querySelector<HTMLAnchorElement>('.history-canonical-link')!;
    expect(a.getAttribute('href')).toBe(`/places/22/#${travelAnchor('guide', record.title)}`);
    expect(entry.querySelectorAll('.history-gateway')).toHaveLength(1);
    expect(page.querySelector('[data-history-key="fuji-test"]')).toBeNull();
  });

  it('keeps the gateway original inline figure, caption, bookmark and credits in each independently mounted page', () => {
    for (let scope = 0; scope < 2; scope++) {
      const page = mount('19', true);
      const entry = findTravelTarget(page, `#${travelAnchor('guide', '精進湖子抱富士')}`)!;
      const src = '/photos/extra-19-b6afaf05f7e9.webp';
      const figure = entry.querySelector<HTMLImageElement>(`img[src="${src}"]`)!.closest('figure')!;
      const caption = figure.querySelector('figcaption')!;
      const originalCaption = caption.outerHTML;
      const originalBookmark = caption.id;
      const copy = figure.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
      entry.append(copy);
      page.querySelector('.pf-extra-gallery')!.append(figure);
      bindHistoryArticles(page, '19'); bindHistoryArticles(page, '19');
      expect(page.querySelectorAll(`img[src="${src}"]`)).toHaveLength(1);
      expect(entry.querySelector(`img[src="${src}"]`)!.closest('figure')).toBe(figure);
      expect(caption.outerHTML).toBe(originalCaption);
      expect(findTravelTarget(page, `#${originalBookmark}`)).toBe(caption);
      expect(entry.querySelector('.history-canonical-link')?.getAttribute('href')).toBe(`/places/22/#${travelAnchor('guide', '富士山頂：淺間大社的土地與信仰')}`);
      expect(entry.querySelector('[data-history-key]')).toBeNull();
    }
  });
});

describe('applied reviewed history records in the actual app DOM', () => {
  it('has unique canonical article targets and retains all source guide categories', () => {
    const records = getHistoryArticles();
    expect(new Set(records.map(r => `${r.code}:${r.kind}:${r.title}`)).size).toBe(records.length);
    for (const pref of PREFECTURES) expect(new Set(getLocalGuide(pref.code)!.items.map(i => i.category))).toContain('castle');
  });
  for (const record of getHistoryArticles()) it(`${record.key}: actual inline photo, citation, native title, old anchors and default visibility`, () => {
    const page = mount(record.code); const entry = findTravelTarget(page, `#${travelAnchor(record.kind, record.title)}`)!;
    expect(entry).not.toBeNull(); expect(entry.getAttribute('aria-label')).toBe(record.title); assertReadable(entry);
    expect(entry.querySelectorAll(`[data-history-key="${record.key}"]`)).toHaveLength(1);
    expect(entry.querySelector('.history-citation')).not.toBeNull();
    expect(entry.querySelector('figure img'), `missing actual inline photo for ${record.key}`).not.toBeNull();
    for (const image of Array.from(entry.querySelectorAll('figure img'))) {
      expect(image.closest('article')).toBe(entry);
      expect(page.querySelectorAll(`img[src="${image.getAttribute('src')}"]`)).toHaveLength(1);
    }
    for (const item of record.photos ?? []) {
      expect(entry.querySelector(`img[src="${item.article.photo.url}"]`), `missing reviewed subject for ${record.key}`).not.toBeNull();
    }
    if (record.key === 'fuji') {
      expect(record.photos!.every(item => item.distinct)).toBe(true);
      expect(entry.querySelectorAll('figure img')).toHaveLength(2);
      expect(entry.textContent).toContain('淺間大社奧宮正面'); expect(entry.textContent).toContain('久須志神社（東北奧宮）');
    }
    if (record.key === 'sannai') expect(entry.querySelector('figcaption')!.textContent).toContain('復原的六根巨柱建築');
    for (const a of Array.from(entry.querySelectorAll<HTMLAnchorElement>('.history-citation, .history-photo-link'))) {
      expect(a.textContent!.trim().length).toBeGreaterThan(1);
      if (a.getAttribute('href')?.startsWith('#')) expect(findTravelTarget(page, a.getAttribute('href')) ?? page.querySelector(`[id="${a.hash.slice(1)}"]`)).not.toBeNull();
    }
    for (const photo of record.photos ?? []) expect(existsSync(new URL('../public' + photo.article.photo.url, import.meta.url))).toBe(true);
    for (const item of getLocalGuide(record.code)!.items) expect(findTravelTarget(page, `#${travelAnchor('guide', item.title)}`)).not.toBeNull();
    const ids = Array.from(page.querySelectorAll('[id]'), n => n.id); expect(new Set(ids).size).toBe(ids.length);
    bindHistoryArticles(page, record.code); expect(entry.querySelectorAll('[data-history-key]')).toHaveLength(1);
  });
});
