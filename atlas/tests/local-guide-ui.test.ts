// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { LocalGuide } from '../src/local-guide-data';
import { PREFECTURE_PROFILES } from '../src/prefecture-profiles.generated';
import type { Prefecture } from '../src/regions';

const sources = vi.hoisted(() => ({ guide: vi.fn(), profile: vi.fn(), sights: vi.fn() }));
vi.mock('../src/local-guide-data', () => ({ getLocalGuide: sources.guide }));
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: sources.profile }));
vi.mock('../src/prefecture-sights', () => ({ getPrefectureSights: sources.sights }));
vi.mock('../src/extra-photos', () => ({ getExtraPhotos: () => [], createExtraPhoto: vi.fn(), normalizeExtraPhotos: () => [] }));
vi.mock('../src/prefecture-tourism', () => ({ getLocalTourism: () => undefined }));
vi.mock('../src/prefecture-resources', () => ({ getPrefectureResource: () => undefined }));
import { createLocalGuide, localGuideHttpsUrl, renderLocalGuide } from '../src/local-guide';
import { mountPrefecture } from '../src/prefecture-page';

const pref: Prefecture = { code: '13', ja: '東京都', zh: '東京都', regionId: 'kanto' };
const photo = { url: '/photos/sample.webp', alt: '原有實景照片', credit: '照片作者', creditUrl: 'https://example.jp/photo' };
const sample = (): LocalGuide => ({
  code: '13', reading: 'とうきょうと', capital: '新宿區',
  population: { persons: 14000000, asOf: '2025-10-01', sourceLabel: '人口統計原表', url: 'https://example.jp/population' },
  area: { squareKilometers: 2199.94, asOf: '2026-07-01', sourceLabel: '國土地理院面積調', url: 'https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf', isReferenceValue: true },
  access: { text: '從機場搭鐵路前往市中心，再轉乘當地路線。', sourceLabel: '官方交通指南', url: 'https://example.jp/access' },
  items: ['food', 'history', 'walk', 'festival', 'season', 'food', 'craft', 'castle', 'history', 'people', 'walk'].map((category, index) => ({
    category, title: `樣本特色 ${index + 1}`, text: `這是第 ${index + 1} 則簡短地方介紹。`, sourceLabel: `樣本來源 ${index + 1}`, url: `https://example.jp/item-${index + 1}`,
  })),
});
let root: HTMLElement;
beforeEach(() => {
  root = document.createElement('main'); document.body.append(root);
  window.history.replaceState({}, '', '/places/13');
  sources.guide.mockReset().mockReturnValue(sample());
  sources.profile.mockReset().mockReturnValue({ ...PREFECTURE_PROFILES['13'], photo });
  sources.sights.mockReset().mockReturnValue([
    { name: '原有景點甲', description: '原有說明甲。', url: 'https://example.jp/sight-a', sourceName: '景點管理方甲' },
    { name: '原有景點乙', description: '原有說明乙。', url: 'https://example.jp/sight-b', sourceName: '景點管理方乙' },
  ]);
});
afterEach(() => { root.remove(); document.documentElement.removeAttribute('data-reading-size'); });

function render(guide = sample()): HTMLElement { const result = renderLocalGuide(pref, guide)!; root.append(result); return result; }

describe('local guide visitor UI', () => {
  it('shows area, official baseline and asterisk explanation for reference values', () => {
    render();
    const row = Array.from(root.querySelectorAll<HTMLElement>('.lg-fact')).find(item => item.querySelector('.lg-fact-label')?.textContent === '面積')!;
    expect(row.textContent).toContain('2,199.94 km²＊');
    expect(row.textContent).toContain('平方公里');
    expect(row.textContent).toContain('2026-07-01');
    expect(row.textContent).toContain('縣界未定區域');
    expect(row.querySelector('a')?.href).toBe('https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf');
    expect(row.querySelector('a')?.target).toBe('_blank');
  });
  it('shows the first three curated items in full with sources beside each item', () => {
    render();
    const visible = Array.from(root.querySelectorAll('.lg-highlight-list .lg-item'));
    expect(visible).toHaveLength(3);
    expect(visible.map(item => item.querySelector('h3')?.textContent)).toEqual(['樣本特色 1', '樣本特色 2', '樣本特色 3']);
    visible.forEach((item, index) => {
      expect(item.closest('details')).toBeNull();
      expect(item.querySelector('p')?.textContent).toBe(`這是第 ${index + 1} 則簡短地方介紹。`);
      expect(item.querySelector('a')?.href).toBe(`https://example.jp/item-${index + 1}`);
    });
    expect(root.querySelectorAll('.lg-item')).toHaveLength(11);
  });

  it('renders only a valid optional video card with safe text, lazy thumbnail and secure YouTube link', () => {
    const guide = sample();
    (guide.items[0] as typeof guide.items[number] & { video?: { title: string; videoId: string } }).video = {
      title: '<img src=x onerror=alert(1)> 樣本影片', videoId: 'Abcdefgh_-1',
    };
    (guide.items[1] as typeof guide.items[number] & { video?: { title: string; videoId: string } }).video = {
      title: '錯誤 ID 不得顯示', videoId: 'bad-id',
    };
    (guide.items[2] as typeof guide.items[number] & { video?: { title: string; videoId: string } }).video = {
      title: '   ', videoId: 'Abcdefgh_-1',
    };

    render(guide);

    const cards = root.querySelectorAll<HTMLAnchorElement>('.lg-item a.pf-sight-video');
    expect(cards).toHaveLength(1);
    expect(cards[0].href).toBe('https://www.youtube.com/watch?v=Abcdefgh_-1');
    expect(cards[0].target).toBe('_blank');
    expect(cards[0].rel).toContain('noopener');
    expect(cards[0].rel).toContain('noreferrer');
    expect(cards[0].getAttribute('aria-label')).toContain('<img src=x onerror=alert(1)> 樣本影片');
    expect(cards[0].getAttribute('aria-label')).toContain('樣本特色 1');
    expect(cards[0].querySelector('img')?.getAttribute('src')).toBe('https://i.ytimg.com/vi/Abcdefgh_-1/hqdefault.jpg');
    expect(cards[0].querySelector('img')?.loading).toBe('lazy');
    expect(cards[0].querySelector('img')?.referrerPolicy).toBe('no-referrer');
    expect(cards[0].querySelector('.pf-sight-video-title')?.textContent).toBe('<img src=x onerror=alert(1)> 樣本影片');
    expect(cards[0].querySelector('.pf-sight-video-context')?.textContent).toBe('相關景點：樣本特色 1');
    expect(root.querySelector('img[onerror]')).toBeNull();

    const withoutVideos = sample();
    root.replaceChildren();
    render(withoutVideos);
    expect(root.querySelector('.lg-item .pf-sight-video')).toBeNull();
  });

  it('renders reading, location, seat, measured population and sourced practical arrival', () => {
    render();
    const facts = root.querySelector('.lg-facts')!;
    expect(facts.textContent).toContain('東京都・とうきょうと');
    expect(facts.textContent).toContain('關東地方');
    expect(facts.textContent).toContain('行政中心新宿區');
    expect(facts.textContent).toContain('14,000,000 人');
    expect(facts.textContent).toContain('統計日期：2025-10-01');
    expect(facts.querySelector('a[href="https://www.soumu.go.jp/denshijiti/code.html"]')).not.toBeNull();
    expect(facts.querySelector('a[href^="https://www.j-lis.go.jp/spd/code-address/"]')).not.toBeNull();
    expect(facts.querySelector<HTMLAnchorElement>('a[href="https://example.jp/population"]')?.target).toBe('_blank');
    expect(facts.querySelector('.lg-arrival')?.textContent).toContain('從機場搭鐵路');
    expect(facts.querySelector<HTMLAnchorElement>('a[href="https://example.jp/access"]')?.rel).toContain('noopener');
  });

  it('opens remaining nonempty categories by default and supplies native toggle feedback', () => {
    render();
    const details = Array.from(root.querySelectorAll<HTMLDetailsElement>('details'));
    expect(details).toHaveLength(8);
    expect(details.every(detail => detail.open && detail.querySelector('.lg-item'))).toBe(true);
    expect(details.map(detail => detail.querySelector('.lg-category-label')?.textContent)).toEqual(['祭典（1）', '四季（1）', '飲食（1）', '工藝（1）', '城郭古蹟（1）', '歷史（1）', '人物（1）', '散步（1）']);
    const first = details[0];
    const summary = first.querySelector('summary')!;
    expect(root.querySelector(`#${summary.getAttribute('aria-controls')}`)).toBe(first.querySelector('.lg-category-items'));
    expect(summary.textContent).toContain('收合');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
    first.open = false; first.dispatchEvent(new Event('toggle'));
    expect(summary.textContent).toContain('展開');
    first.open = true; first.dispatchEvent(new Event('toggle'));
    expect(summary.textContent).toContain('收合');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('已展開祭典，1 則內容。');
    first.open = false; first.dispatchEvent(new Event('toggle'));
    expect(summary.textContent).toContain('展開');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('已收合祭典。');
  });

  it('keeps initial native toggle events silent and preserves a clicked closed chapter during scroll', async () => {
    render();
    const chapters = Array.from(root.querySelectorAll<HTMLDetailsElement>('details.lg-category'));
    expect(root.querySelector('.lg-more-hint')).toBeNull();
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
    chapters.forEach(chapter => chapter.dispatchEvent(new Event('toggle')));
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
    const chapter = chapters[0];
    chapter.querySelector('summary')!.click();
    await vi.waitFor(() => expect(chapter.querySelector('.lg-toggle-hint')?.textContent).toBe('展開'));
    expect(chapter.open).toBe(false);
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    expect(chapter.open).toBe(false);
    expect(chapters.slice(1).every(detail => detail.open)).toBe(true);
    chapter.querySelector('summary')!.click();
    await vi.waitFor(() => expect(chapter.querySelector('.lg-toggle-hint')?.textContent).toBe('收合'));
    expect(chapter.open).toBe(true);
  });

  it('does not duplicate highlights and omits empty disclosure headings', () => {
    const guide = sample(); guide.items = [guide.items[0], guide.items[1], guide.items[2], { ...guide.items[0] }];
    render(guide);
    expect(root.querySelectorAll('.lg-item')).toHaveLength(3);
    expect(root.querySelector('details, .lg-more, [role="status"]')).toBeNull();
    guide.items = []; root.replaceChildren(); render(guide);
    expect(root.querySelector('.lg-highlights')).toBeNull();
    expect(root.querySelector('.lg-facts')).not.toBeNull();
  });

  it('keeps shared sources on their own items while avoiding repeated external links', () => {
    const guide = sample(); guide.items[1].url = guide.items[0].url;
    render(guide);
    const first = root.querySelector<HTMLAnchorElement>('.lg-highlight-list .lg-item:first-child a')!;
    const second = root.querySelector<HTMLAnchorElement>('.lg-highlight-list .lg-item:nth-child(2) a')!;
    expect(second.getAttribute('href')).toBe(`#${first.id}`);
    expect(second.textContent).toContain('樣本來源 2');
    expect(second.target).toBe('');
    expect(root.querySelectorAll('a[href="https://example.jp/item-1"]')).toHaveLength(1);
  });

  it('renders inert text and rejects unsafe, credentialed and non-HTTPS sources', () => {
    const guide = sample(); guide.items[0].title = '<img src=x onerror=alert(1)>';
    guide.items[0].text = '<script>alert(1)</script>';
    guide.items[1].url = 'javascript:alert(1)'; guide.items[2].url = 'https://user:pass@example.jp/';
    guide.population.url = 'http://example.jp/'; guide.access.url = '//example.jp/';
    render(guide);
    expect(root.querySelector('img, script')).toBeNull();
    expect(root.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(root.textContent).toContain('<script>alert(1)</script>');
    expect(root.textContent).not.toContain('樣本特色 2');
    expect(root.textContent).not.toContain('樣本特色 3');
    expect(Array.from(root.querySelectorAll('.lg-fact')).find(row => row.querySelector('.lg-fact-label')?.textContent === '人口')).toBeUndefined();
    expect(Array.from(root.querySelectorAll('.lg-fact')).find(row => row.querySelector('.lg-fact-label')?.textContent === '面積')?.querySelector('a')?.href).toBe('https://www.gsi.go.jp/KOKUJYOHO/MENCHO/backnumber/GSI-menseki20260701.pdf');
    expect(root.querySelector('.lg-arrival')).toBeNull();
    for (const url of ['http://example.jp', '//example.jp', 'data:text/html,a', 'https://user@example.jp', 'https://example.jp\\evil', 'https://example.jp/\n', '']) expect(localGuideHttpsUrl(url)).toBeNull();
    expect(localGuideHttpsUrl('https://example.jp/path?q=1')).toBe('https://example.jp/path?q=1');
  });

  it('never modifies frozen input and omits invalid population instead of inventing facts', () => {
    const guide = sample(); guide.population.persons = NaN;
    const original = JSON.stringify(guide);
    guide.items.forEach(Object.freeze); Object.freeze(guide.items);
    Object.freeze(guide.population); Object.freeze(guide.access); Object.freeze(guide);
    expect(() => render(guide)).not.toThrow();
    expect(JSON.stringify(guide)).toBe(original);
    expect(Array.from(root.querySelectorAll('.lg-fact')).find(row => row.querySelector('.lg-fact-label')?.textContent === '人口')?.querySelector('.lg-measurement') ?? null).toBeNull();
  });

  it('omits absent or mismatched data', () => {
    sources.guide.mockReturnValue(undefined);
    expect(createLocalGuide(pref)).toBeNull();
    expect(sources.guide).toHaveBeenCalledWith('13');
    expect(renderLocalGuide(pref, { ...sample(), code: '20' })).toBeNull();
  });

  it('mounts beneath the original hero without changing photo, guide anchors, sights or sole camera action', () => {
    const guide = sample(); guide.items[0].url = PREFECTURE_PROFILES['13'].sourceUrl;
    sources.guide.mockReturnValue(guide);
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    expect(root.querySelector('.pf-hero')?.nextElementSibling).toBe(root.querySelector('.pf-local-guide'));
    expect(root.querySelector('.pf-local-guide')?.nextElementSibling).toBe(root.querySelector('.pf-tokyo-core'));
    expect(root.querySelector('.pf-tokyo-core')?.nextElementSibling).toBe(root.querySelector('.pf-sights'));
    expect(root.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(photo.url);
    expect(root.querySelector('.pf-photo-image')?.getAttribute('alt')).toBe(photo.alt);
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(2);
    expect(root.querySelectorAll('a[href^="/map/"]')).toHaveLength(1);
    expect(root.querySelector('.pf-shortcuts a[href="#pf-sights-title"]')).not.toBeNull();
    expect(root.querySelectorAll(`a[href="${PREFECTURE_PROFILES['13'].sourceUrl}"]`)).toHaveLength(1);
    const itemSource = root.querySelector<HTMLAnchorElement>('.lg-highlight-list .lg-item a')!;
    expect(root.querySelector(itemSource.getAttribute('href')!)).toBe(root.querySelector('.pf-guide'));
  });

  it('does not enrich mocked profiles or manufacture missing photos', () => {
    sources.profile.mockReturnValue({ intro: '自訂介紹', sourceName: '自訂來源', sourceUrl: 'https://example.jp/profile' });
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    expect(root.querySelector('.pf-local-guide, img')).toBeNull();
    expect(sources.guide).not.toHaveBeenCalled();
    sources.profile.mockReturnValue({ ...PREFECTURE_PROFILES['13'] });
    mountPrefecture(root, { cameras: [], doors: [] }, pref);
    expect(root.querySelector('.pf-local-guide')).not.toBeNull();
    expect(root.querySelector('img')).toBeNull();
  });

  it('keeps normal/XL mobile content in natural single-column flow without overlays or clipping', () => {
    const css = readFileSync(`${process.cwd()}/src/local-guide.css`, 'utf8');
    expect(css).toContain('@media (max-width: 760px)');
    expect(css).toContain("html[data-reading-size='xl'] .pf-page .pf-local-guide { grid-template-columns: minmax(0, 1fr); }");
    expect(css).toContain('min-height: 48px');
    expect(css).toContain('.lg-summary:focus-visible');
    expect(css).not.toMatch(/max-height:|position:\s*fixed|line-clamp|overflow-y:\s*(auto|scroll)/);
    document.documentElement.dataset.readingSize = 'xl'; render();
    expect(root.querySelectorAll('.lg-highlight-list .lg-item')).toHaveLength(3);
    expect(root.querySelectorAll('.lg-facts')).toHaveLength(1);
  });
});
