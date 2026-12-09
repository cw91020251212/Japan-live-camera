// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { mountHome } from '../src/home';
import { mountPrefecture } from '../src/prefecture-page';
import { mountPrefectureDirectory } from '../src/prefecture-directory';
import { mountMap } from '../src/map-page';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import type { Catalog } from '../src/catalog';

const catalog = { cameras: [], doors: [] } as unknown as Catalog;
const toya = '洞爺湖';
const title = '有珠山纜車';
function root() { const el = document.createElement('main'); document.body.replaceChildren(el); return el; }
afterEach(() => { history.replaceState({}, '', '/'); document.body.replaceChildren(); vi.restoreAllMocks(); });

it('finds Lake Toya in the real Hokkaido article body and opens the exact collapsed article (not a LIVE CAM)', async () => {
  const home = root(); home.className = 'home-main';
  history.replaceState({}, '', '/?q=' + encodeURIComponent(toya) + '#home-search-results');
  mountHome(home, catalog);
  await vi.waitFor(() => expect(home.querySelector('.travel-match a')).not.toBeNull(), { timeout: 5000 });
  const result = Array.from(home.querySelectorAll<HTMLAnchorElement>('.travel-match a')).find(a => a.textContent?.includes(title))!;
  expect(result.textContent).toContain('內文'); expect(result.textContent).toContain(toya);
  const url = new URL(result.href);
  expect(url.pathname).toBe('/places/01/'); expect(url.hash).toBe('#' + travelAnchor('guide', title));
  expect(url.searchParams.has('camera')).toBe(false);
  history.replaceState({}, '', url.pathname + url.hash);
  const place = root(); mountPrefecture(place, catalog, PREFECTURES.find(p => p.code === '01')!);
  const target = document.getElementById(url.hash.slice(1))!;
  expect(target.querySelector('h3')?.textContent).toBe(title);
  expect(target.querySelector('p')?.textContent).toContain(toya);
  expect(target.closest('details')?.open).toBe(true); expect(document.activeElement).toBe(target);
});

it('offers a real full-site search when the county-name filter finds no county', () => {
  const dir = root(); const dispose = mountPrefectureDirectory(dir);
  const input = dir.querySelector<HTMLInputElement>('input[type=search]')!; input.value = toya;
  dir.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  const link = dir.querySelector<HTMLAnchorElement>('.directory-text-search')!;
  expect(link.hidden).toBe(false); expect(new URL(link.href).searchParams.get('q')).toBe(toya);
  expect(link.hash).toBe('#home-search-results'); dispose();
});

it('offers a travel-text link, not a made-up map marker, on an empty camera search', async () => {
  const map = root(); history.replaceState({}, '', '/map/all'); mountMap(map, catalog, 'all', null);
  Array.from(map.querySelectorAll('button')).find(button => button.textContent === '找鏡頭')!.click();
  const input = map.querySelector<HTMLInputElement>('input[type=search]')!; input.value = toya;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.waitFor(() => expect(map.querySelector('.ma-content-search')).not.toBeNull());
  expect(map.querySelectorAll('.ma-result-button')).toHaveLength(0);
  const link = map.querySelector<HTMLAnchorElement>('.ma-content-search')!;
  expect(new URL(link.href).searchParams.get('q')).toBe(toya); expect(link.hash).toBe('#home-search-results');
});
