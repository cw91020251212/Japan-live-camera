// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountHomeSearch, type HomeTravelHit } from '../src/home-search';
import { mountHome } from '../src/home';
import type { Catalog } from '../src/catalog';
import type { Camera } from '../src/classify';

const camera = (index: number): Camera => ({
  id: `camera-${index}`, name: `東京鏡頭 ${index}`, place: `東京街景 ${index}`,
  prefectureJa: '東京都', prefectureZh: '東京都', regionId: 'kanto',
  category: 'tourism', kind: 'video', latitude: 35.7, longitude: 139.7,
  pageUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  embedUrl: 'https://www.youtube.com/embed/abcdefghijk', mediaUrl: null,
  provider: '測試', refreshSeconds: null, hidden: false,
});
const catalog: Catalog = { cameras: Array.from({ length: 23 }, (_, index) => camera(index)), doors: [] };
const hit = (index = 0, overrides: Partial<HomeTravelHit> = {}): HomeTravelHit => ({
  code: '01', prefecture: '北海道', title: `洞爺湖周邊 ${index}`,
  snippet: `湖畔步道可眺望羊蹄山，這是段落內的原文 ${index}。`,
  anchor: `travel-${index}`, match: 'body', ...overrides,
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
type Module = { searchTravel(query: string): HomeTravelHit[] };
let root: HTMLElement;
let input: HTMLInputElement;
let results: HTMLElement;
function mount(loader: () => Promise<Module>, cameras = catalog) {
  root.innerHTML = '<section class="hero-wrap"><div class="hero-inner"><form class="spot-search" role="search"><input id="spot" type="search" aria-expanded="false"><button type="submit">搜尋</button></form><div class="result-box" id="home-search-results" hidden></div></div></section>';
  input = root.querySelector('#spot')!;
  results = root.querySelector('.result-box')!;
  mountHomeSearch(root, cameras, loader);
}
function query(value: string) { input.value = value; input.dispatchEvent(new Event('input')); }
function submit() { root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); }
async function settle() { for (let i = 0; i < 8; i++) await Promise.resolve(); }
beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/');
  document.body.innerHTML = '<main class="home-main"></main>';
  root = document.querySelector('main')!;
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); root.remove(); });

describe('unified homepage content search', () => {
  it('keeps one main search and labels its broader scope without changing the photograph', () => {
    mountHome(root, { cameras: [], doors: [] });
    expect(root.querySelectorAll('.hero-wrap [role="search"]')).toHaveLength(1);
    expect(root.querySelector('label[for="spot"]')?.textContent).toContain('鏡頭與旅遊內文');
    expect(root.querySelector('#spot')?.getAttribute('placeholder')).toBe('搜地名或關鍵詞');
    expect(readFileSync('src/home-reading.css','utf8')).toContain('.home-main .spot-search input::placeholder { color: #858d86; opacity: 1; }');
    expect(root.querySelector('.hero')?.firstElementChild?.className).toBe('hero-scene');
    expect(root.querySelector('.hero-scene [role="search"]')).toBeNull();
  });

  it('does not import travel data on mount, whitespace, or empty all-camera submission', async () => {
    const loader = vi.fn().mockResolvedValue({ searchTravel: vi.fn(() => []) });
    mount(loader);
    query('   ');
    submit();
    await settle();
    expect(loader).not.toHaveBeenCalled();
    expect(results.querySelectorAll('.match-row')).toHaveLength(8);
    query('東京');
    await settle();
    expect(loader).toHaveBeenCalledOnce();
    query('北海道');
    await settle();
    expect(loader).toHaveBeenCalledOnce();
  });

  it('keeps camera links, posters, Enter and ArrowDown usable synchronously while loading', async () => {
    const pending = deferred<Module>();
    mount(() => pending.promise);
    query('東京');
    const first = results.querySelector<HTMLAnchorElement>('.match-list a')!;
    expect(first.getAttribute('href')).toContain('camera=camera-0');
    expect(first.querySelector('img')).not.toBeNull();
    expect(results.querySelector('.travel-search-group')?.getAttribute('aria-busy')).toBe('true');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    expect(document.activeElement).toBe(first);
    submit();
    const submitted = results.querySelector<HTMLAnchorElement>('.match-list a')!;
    expect(document.activeElement).toBe(submitted);
    pending.resolve({ searchTravel: () => [hit()] });
    await settle();
    expect(document.activeElement).toBe(submitted);
    expect(results.querySelector('.match-list a')).toBe(submitted);
  });

  it('groups actual excerpts by prefecture, distinguishes body and title matches, and uses nested local destinations', async () => {
    vi.stubEnv('BASE_URL', '/machiatlas/');
    mount(async () => ({ searchTravel: () => [hit(), hit(1, { code: '13', prefecture: '東京都', title: '東京散步', match: 'title' })] }));
    query('洞爺湖');
    await settle();
    expect(results.querySelectorAll('.travel-prefecture h3')).toHaveLength(2);
    const links = results.querySelectorAll<HTMLAnchorElement>('.travel-match a');
    expect(links[0].getAttribute('href')).toBe('/machiatlas/places/01/#travel-0');
    expect(links[0].querySelector('strong')?.textContent).toBe('洞爺湖周邊 0');
    expect(links[0].querySelector('.travel-snippet')?.textContent).toBe(hit().snippet);
    expect(links[0].textContent).toContain('內文符合');
    expect(links[1].textContent).toContain('標題符合');
    expect(results.querySelector('[role="status"]')?.textContent).toBe('0 個鏡頭 · 2 筆旅遊文字');
    expect(results.querySelector('.travel-search-group')?.textContent).not.toMatch(/LIVE|即時/);
  });

  it('treats user and data strings as text, not unsafe highlighted HTML or external URLs', async () => {
    mount(async () => ({ searchTravel: () => [hit(0, {
      prefecture: '<img src=x onerror=alert(1)>', title: '<script>alert(1)</script>',
      snippet: '<svg onload=alert(1)> & "原文"', code: '../../evil', anchor: '" onclick="alert(1)',
    })] }));
    query('<img onerror=alert(1)>');
    await settle();
    const group = results.querySelector('.travel-search-group')!;
    expect(group.querySelector('img, script, svg, [onclick], [onerror], [onload]')).toBeNull();
    expect(group.querySelector('strong')?.textContent).toBe('<script>alert(1)</script>');
    expect(group.querySelector('.travel-snippet')?.textContent).toBe('<svg onload=alert(1)> & "原文"');
    expect(group.querySelector('a')?.getAttribute('href')).toMatch(/^\/places\/\.\.\%2F\.\.\%2Fevil\/#/);
  });

  it('paginates both groups independently until all matches can be reached and focuses new rows', async () => {
    const pending = deferred<Module>();
    mount(() => pending.promise);
    query('東京');
    results.querySelector<HTMLButtonElement>('.more-matches')!.click();
    const focusedCamera = document.activeElement;
    pending.resolve({ searchTravel: () => Array.from({ length: 29 }, (_, index) => hit(index, { code: index % 2 ? '13' : '01', prefecture: index % 2 ? '東京都' : '北海道' })) });
    await settle();
    expect(results.querySelectorAll('.match-row')).toHaveLength(18);
    expect(document.activeElement).toBe(focusedCamera);
    expect(results.querySelectorAll('.travel-match')).toHaveLength(8);
    results.querySelector<HTMLButtonElement>('.more-travel-matches')!.click();
    expect(results.querySelectorAll('.travel-match')).toHaveLength(18);
    expect(document.activeElement).toBe(results.querySelector('[data-travel-index="8"]'));
    while (results.querySelector('.more-travel-matches')) results.querySelector<HTMLButtonElement>('.more-travel-matches')!.click();
    while (results.querySelector('.more-matches')) results.querySelector<HTMLButtonElement>('.more-matches')!.click();
    expect(results.querySelectorAll('.travel-match')).toHaveLength(29);
    expect(results.querySelectorAll('.match-row')).toHaveLength(23);
  });

  it('uses only the latest typed query after a delayed import resolves', async () => {
    const pending = deferred<Module>();
    const searchTravel = vi.fn((q: string) => [hit(0, { title: q })]);
    mount(() => pending.promise);
    query('舊查詢');
    query('新查詢');
    pending.resolve({ searchTravel });
    await settle();
    expect(searchTravel).toHaveBeenCalledExactlyOnceWith('新查詢');
    expect(results.querySelector('.travel-match strong')?.textContent).toBe('新查詢');
  });

  it.each(['clear', 'Escape', 'outside', 'blank-submit'])('does not revive pending results after %s', async action => {
    const pending = deferred<Module>();
    const searchTravel = vi.fn(() => [hit()]);
    mount(() => pending.promise);
    query('東京');
    if (action === 'clear') query('');
    if (action === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    if (action === 'outside') document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    if (action === 'blank-submit') { input.value = ''; submit(); }
    pending.resolve({ searchTravel });
    await settle();
    expect(searchTravel).not.toHaveBeenCalled();
    expect(results.querySelector('.travel-match')).toBeNull();
    expect(results.hidden).toBe(action !== 'blank-submit');
  });

  it('reopens an escaped query while sharing its pending import and retaining camera focus', async () => {
    const pending = deferred<Module>();
    const loader = vi.fn(() => pending.promise);
    mount(loader);
    query('東京');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    submit();
    const cameraLink = document.activeElement;
    pending.resolve({ searchTravel: () => [hit()] });
    await settle();
    expect(loader).toHaveBeenCalledOnce();
    expect(results.hidden).toBe(false);
    expect(results.querySelectorAll('.travel-match')).toHaveLength(1);
    expect(document.activeElement).toBe(cameraLink);
  });

  it('contains import failures, retains cameras and focus, and permits a fresh retry', async () => {
    const pending = deferred<Module>();
    const loader = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue({ searchTravel: () => [hit()] });
    mount(loader);
    query('東京');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    const focusedCamera = document.activeElement;
    pending.reject(new Error('offline'));
    await settle();
    expect(results.querySelector('.retry-travel-search')).not.toBeNull();
    expect(results.querySelectorAll('.match-row')).toHaveLength(8);
    expect(document.activeElement).toBe(focusedCamera);
    results.querySelector<HTMLButtonElement>('.retry-travel-search')!.click();
    await settle();
    expect(loader).toHaveBeenCalledTimes(2);
    expect(results.querySelectorAll('.travel-match')).toHaveLength(1);
  });

  it('ignores rejection after clearing, then renders an honest empty text result on retry', async () => {
    const pending = deferred<Module>();
    const loader = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue({ searchTravel: () => [] });
    mount(loader);
    query('舊查詢');
    query('');
    pending.reject(new Error('offline'));
    await settle();
    expect(results.hidden).toBe(true);
    expect(results.querySelector('.retry-travel-search')).toBeNull();
    query('東京');
    await settle();
    expect(results.querySelector('.travel-search-group')?.textContent).toContain('找不到相符旅遊文字');
    expect(results.querySelector('[role="status"]')?.textContent).toBe('23 個鏡頭 · 0 筆旅遊文字');
  });

  it('allows ArrowDown into text-only results, native links and Escape focus recovery', async () => {
    mount(async () => ({ searchTravel: () => [hit(), hit(1)] }));
    query('洞爺湖');
    await settle();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    const links = results.querySelectorAll<HTMLAnchorElement>('.travel-match a');
    expect(document.activeElement).toBe(links[0]);
    links[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(links[1]);
    links[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(links[0]);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.activeElement).toBe(input);
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  it('runs a bounded shared q through the same search and scrolls only the explicit results anchor once', async () => {
    const scroll = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
    const searchTravel = vi.fn(() => [hit()]);
    history.replaceState(null, '', '/?q=%20洞爺湖%20#home-search-results');
    mount(async () => ({ searchTravel }));
    expect(input.value).toBe('洞爺湖');
    expect(results.hidden).toBe(false);
    expect(scroll).toHaveBeenCalledOnce();
    expect(document.activeElement).not.toBe(input);
    await settle();
    expect(searchTravel).toHaveBeenCalledExactlyOnceWith('洞爺湖');
    query('東京');
    await settle();
    expect(scroll).toHaveBeenCalledOnce();
    expect(new URLSearchParams(location.search).get('q')).toBe(' 洞爺湖 ');
    history.replaceState(null, '', '/?q=' + '字'.repeat(100) + '#other');
    mount(async () => ({ searchTravel }));
    expect(input.value).toHaveLength(64);
    expect(scroll).toHaveBeenCalledOnce();
    history.replaceState(null, '', '/?q=%20%20#home-search-results');
    const loader = vi.fn();
    mount(loader);
    expect(results.hidden).toBe(true);
    expect(loader).not.toHaveBeenCalled();
    expect(scroll).toHaveBeenCalledOnce();
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
  });

  it('suppresses empty-camera advice and completes Enter focus when useful text arrives', async () => {
    const pending = deferred<Module>();
    mount(() => pending.promise);
    query('洞爺湖');
    submit();
    expect(document.activeElement).toBe(results.querySelector('.close-result'));
    pending.resolve({ searchTravel: () => [hit()] });
    await settle();
    expect(results.querySelector<HTMLElement>('.camera-search-group')!.hidden).toBe(true);
    expect(results.querySelector('[role="status"]')?.textContent).toBe('0 個鏡頭 · 1 筆旅遊文字');
    expect(document.activeElement).toBe(results.querySelector('.travel-match a'));
  });

  it.each(['input', 'away-and-back', 'not-submitted'])('does not steal delayed text-only focus after %s', async action => {
    const pending = deferred<Module>();
    mount(() => pending.promise);
    query('洞爺湖');
    if (action !== 'not-submitted') submit();
    if (action === 'input') input.focus();
    if (action === 'away-and-back') {
      const close = results.querySelector<HTMLElement>('.close-result')!;
      input.focus();
      close.focus();
    }
    const before = document.activeElement;
    pending.resolve({ searchTravel: () => [hit()] });
    await settle();
    expect(results.querySelectorAll('.travel-match')).toHaveLength(1);
    expect(document.activeElement).toBe(before);
  });

  it('has a lazy-only data boundary and scoped rem styles without clipped excerpts', () => {
    const source = readFileSync('src/home-search.ts', 'utf8');
    expect(source).toContain("import('./travel-search')");
    expect(source).not.toMatch(/import\s+.*from\s+['"]\.\/travel-search/);
    const css = readFileSync('src/home-search.css', 'utf8');
    expect(css).toContain('white-space: normal;');
    expect(css).toContain('overflow-wrap: anywhere;');
    expect(css).not.toMatch(/font-size:\s*\d+px|line-clamp|text-overflow:\s*ellipsis/);
    expect(css).not.toMatch(/\.place-main|\.map-main|\.site-header/);
  });
});
