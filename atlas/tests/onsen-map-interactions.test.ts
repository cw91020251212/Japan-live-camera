// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import L from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountOnsenMap } from '../src/onsen-map';
import { ONSEN_PHOTOS, onsenPhotosForArea } from '../src/onsen-photo-data';

vi.hoisted(() => {
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) });
});

let root: HTMLElement;
beforeEach(() => {
  history.replaceState({}, '', '/onsen/');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
});
afterEach(() => { root.remove(); vi.restoreAllMocks(); });

describe('onsen map interactions', () => {
  it('loads with a ready map and the original prefecture picker', () => {
    expect(() => mountOnsenMap(root, new URLSearchParams())).not.toThrow();
    expect(root.querySelector('.pa-picker-toggle')).toBeTruthy();
    expect(root.querySelectorAll('.mt-marker')).toHaveLength(60);
  });
  it('numbers every onsen directory item in its stable 001–079 order', () => {
    mountOnsenMap(root, new URLSearchParams());
    const numbers = Array.from(root.querySelectorAll<HTMLElement>('.on-area-card-number'), item => item.textContent);
    expect(numbers).toHaveLength(79);
    expect(new Set(numbers).size).toBe(79);
    expect(numbers[0]).toBe('001');
    expect(numbers.at(-1)).toBe('079');
    const lastCard = root.querySelectorAll<HTMLElement>('.on-area-card').item(78);
    const lastName = lastCard.querySelector('h3')!.textContent!.replace(/^079\s*/, '');
    const search = root.querySelector<HTMLInputElement>('.on-search')!;
    search.value = lastName;
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelector('.on-area-card-number')?.textContent).toBe('079');
  });
  it('shows an explicit empty state when no onsen matches the search', () => {
    mountOnsenMap(root, new URLSearchParams());
    const search = root.querySelector<HTMLInputElement>('.on-search')!;
    search.value = 'no-such-onsen-query';
    search.dispatchEvent(new Event('input', {bubbles:true}));
    expect(root.querySelectorAll('.on-area-card')).toHaveLength(0);
    expect(root.querySelector('.on-empty')?.textContent).toContain('沒有符合條件');
    expect(root.querySelector('.on-list-count')?.textContent).toBe('0 / 79個');
  });
  it('shows an onsen icon instead of a Chinese label below the total', () => {
    mountOnsenMap(root, new URLSearchParams());
    const count = root.querySelector<HTMLElement>('.on-count')!;
    expect(count.querySelector('strong')?.textContent).toBe('79');
    expect(count.querySelector<HTMLImageElement>('img')?.getAttribute('src')).toContain('icons/onsen-picker-icon.png');
    expect(count.querySelector<HTMLImageElement>('img')?.alt).toBe('溫泉區');
    expect(count.querySelector('span')).toBeNull();
  });
  it('uses the supplied hot-spring icon and the shorter section labels', () => {
    mountOnsenMap(root, new URLSearchParams());
    const toggle = root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;
    expect(toggle.textContent).toBe('');
    expect(toggle.getAttribute('aria-label')).toBe('選都道府縣');
    expect(toggle.querySelector('img')?.getAttribute('src')).toContain('icons/onsen-picker-icon.png');
    expect(root.querySelector('.on-tab[data-tab="areas"]')?.textContent).toBe('溫泉區地圖');
    expect(root.querySelector('.on-tab[data-tab="baths"]')?.textContent).toContain('免費足湯');
    expect(root.querySelector('.on-baths-panel h2')?.textContent).toBe('免費足湯');
  });
  it('shows only numbered footbath markers on the map while the footbath tab is active', () => {
    mountOnsenMap(root, new URLSearchParams());
    const areas = root.querySelector<HTMLElement>('.on-areas-panel')!;
    const side = root.querySelector<HTMLElement>('.on-side')!;
    const baths = root.querySelector<HTMLElement>('.on-baths-panel')!;
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    expect(areas.hidden).toBe(false);
    expect(side.hidden).toBe(true);
    expect(baths.hidden).toBe(false);
    expect(root.querySelectorAll('.mt-marker')).toHaveLength(0);
    expect(root.querySelectorAll('.on-bath-map-marker')).toHaveLength(17);
    const listNumbers = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-location-number'), item => item.textContent);
    expect(listNumbers).toHaveLength(17);
    expect(new Set(listNumbers).size).toBe(17);
    expect(listNumbers[0]).toBe('001');
    expect(listNumbers.at(-1)).toBe('017');
    expect(Array.from(root.querySelectorAll<HTMLElement>('.on-bath-map-marker-number'), item => item.textContent)).toEqual(listNumbers);
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="areas"]')!.click();
    expect(side.hidden).toBe(false);
    expect(root.querySelectorAll('.on-bath-map-marker')).toHaveLength(0);
    expect(root.querySelectorAll('.mt-marker')).toHaveLength(60);
  });
  it('opens Street View from an onsen-area map marker without requiring an API key',()=>{
    const markerFactory=vi.spyOn(L,'marker');
    mountOnsenMap(root,new URLSearchParams());
    const marker=markerFactory.mock.results.map(result=>result.value as L.Marker).find(item=>item.options.alt?.includes('溫泉區代表位置'))!;
    const popup=document.createElement('div');popup.innerHTML=String(marker.getPopup()?.getContent());
    const link=popup.querySelector<HTMLAnchorElement>('.mt-popup-street-view')!;
    expect(new URL(link.href).searchParams.get('map_action')).toBe('pano');
    expect(new URL(link.href).searchParams.get('viewpoint')).toBe(`${marker.getLatLng().lat},${marker.getLatLng().lng}`);
    expect(link.target).toBe('_blank');expect(link.rel).toContain('noopener');
  });
  it('opens Street View from a footbath map marker',()=>{
    const markerFactory=vi.spyOn(L,'marker');
    mountOnsenMap(root,new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const marker=markerFactory.mock.results.map(result=>result.value as L.Marker).find(item=>item.options.alt?.includes('足湯位置'))!;
    const popup=document.createElement('div');popup.innerHTML=String(marker.getPopup()?.getContent());
    const link=popup.querySelector<HTMLAnchorElement>('.mt-popup-street-view')!;
    expect(new URL(link.href).searchParams.get('map_action')).toBe('pano');
    expect(new URL(link.href).searchParams.get('viewpoint')).toBe(`${marker.getLatLng().lat},${marker.getLatLng().lng}`);
    expect(link.target).toBe('_blank');expect(link.rel).toContain('noopener');
  });
  it('shows footbath-specific controls and status when filtering and restores the onsen search', () => {
    mountOnsenMap(root, new URLSearchParams());
    const controls = root.querySelector<HTMLFormElement>('.on-controls')!;
    const mapColumn = root.querySelector<HTMLElement>('.on-map-column')!;
    const status = root.querySelector<HTMLElement>('.on-status')!;
    const toggle = root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;
    const hokkaido = root.querySelector<HTMLButtonElement>('.pa-picker-option[data-pref-code="01"]')!;
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    expect(controls.hidden).toBe(true);
    expect(mapColumn.getAttribute('aria-label')).toBe('足湯位置地圖');
    expect(status.textContent).toBe('足湯地圖有 17 個可定位標記');
    toggle.click(); hokkaido.click();
    expect(status.textContent).toBe('足湯地圖有 2 個可定位標記');
    expect(root.querySelectorAll('.on-bath-map-marker')).toHaveLength(2);
    toggle.click(); hokkaido.click();
    expect(new URL(location.href).searchParams.has('pref')).toBe(false);
    expect(status.textContent).toBe('足湯地圖有 17 個可定位標記');
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="areas"]')!.click();
    expect(controls.hidden).toBe(false);
    expect(mapColumn.getAttribute('aria-label')).toBe('溫泉位置地圖');
  });
  it('clears Hokkaido when the selected prefecture is clicked again', () => {
    mountOnsenMap(root, new URLSearchParams());
    const toggle = root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!;
    const hokkaido = root.querySelector<HTMLButtonElement>('.pa-picker-option[data-pref-code="01"]')!;
    toggle.click(); hokkaido.click();
    expect(hokkaido.getAttribute('aria-selected')).toBe('true');
    expect(new URL(location.href).searchParams.get('pref')).toBe('01');
    expect(root.querySelectorAll('.on-area-card').length).toBeLessThan(79);
    toggle.click(); hokkaido.click();
    expect(hokkaido.getAttribute('aria-selected')).toBe('false');
    expect(new URL(location.href).searchParams.has('pref')).toBe(false);
    expect(root.querySelectorAll('.on-area-card')).toHaveLength(79);
  });
  it('does not add a map-height drag handle', () => {
    mountOnsenMap(root, new URLSearchParams());
    expect(root.querySelector('.on-map-resize-handle')).toBeNull();
    expect(root.querySelector<HTMLElement>('.on-map-frame')!.style.height).toBe('');
  });
  it('marks the selected directory item as pressed', () => {
    mountOnsenMap(root, new URLSearchParams());
    const button = root.querySelector<HTMLButtonElement>('.on-select-area')!;
    button.click();
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
  it('opens a verified footbath map and a directions link on the first tap', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const card = root.querySelector<HTMLElement>('.on-bath-card')!;
    expect(card.textContent).toContain('二見足湯');
    expect(card.querySelector('iframe')).toBeNull();
    card.querySelector<HTMLButtonElement>('.on-bath-show-map')!.click();
    expect(card.querySelector('iframe')?.getAttribute('title')).toContain('二見');
    expect(card.querySelector<HTMLAnchorElement>('.on-bath-map-link')?.href).toContain('google.com/maps/dir');
    expect(card.querySelector<HTMLAnchorElement>('.on-bath-location-source')?.href).toMatch(/^https:\/\//);
  });
  it('uses the verified Google place name for Futami directions', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const card = root.querySelector<HTMLElement>('.on-bath-card')!;
    card.querySelector<HTMLButtonElement>('.on-bath-show-map')!.click();
    expect(new URL(card.querySelector('iframe')!.src).searchParams.get('q')).toBe('二見の足湯 定山渓');
    expect(new URL(card.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('二見の足湯 定山渓');
    expect(card.textContent).toContain('Google 地圖具名地點');
  });
  it('lists the six individually verified Yuda baths and three Tamatsukuri baths', () => {
    const locations = JSON.parse(readFileSync('src/onsen-bath-locations.json', 'utf8')) as Array<{id:string}>;
    expect(locations.filter(location => location.id === 'yuda-onsen-public-ashiyu-six')).toHaveLength(6);
    expect(locations.filter(location => location.id === 'tamatsukuri-onsen-public-ashiyu-three')).toHaveLength(3);
  });
  it('stores map coordinates only when their source has been verified', () => {
    const locations = JSON.parse(readFileSync('src/onsen-bath-locations.json', 'utf8')) as Array<{lat:number|null;lon:number|null}>;
    expect(locations).toHaveLength(17);
    expect(locations.filter(location => typeof location.lat === 'number' && typeof location.lon === 'number')).toHaveLength(17);
    expect(locations[0]).toMatchObject({id:'jozankei-futami-ashiyu',lat:42.964927,lon:141.1599354});
  });
  it('targets a verified Yuda footbath coordinate and labels plaza-only positioning', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const card = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-card')).find(item => item.querySelector('h3')?.textContent?.includes('湯田温泉公共足湯'))!;
    const office = Array.from(card.querySelectorAll<HTMLElement>('.on-bath-location-item')).find(item => item.querySelector('h4')?.textContent?.includes('観光案内所'))!;
    office.querySelector<HTMLButtonElement>('.on-bath-show-map')!.click();
    expect(new URL(office.querySelector('iframe')!.src).searchParams.get('q')).toBe('34.16431171,131.45675013');
    expect(new URL(office.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('34.16431171,131.45675013');
    const tamatsukuri = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-card')).find(item => item.querySelector('h3')?.textContent?.includes('玉造温泉街足湯'))!;
    const plaza = Array.from(tamatsukuri.querySelectorAll<HTMLElement>('.on-bath-location-item')).find(item => item.querySelector('h4')?.textContent?.includes('姫神広場'))!;
    expect(new URL(plaza.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('姫神広場 足湯 玉造温泉');
    expect(plaza.textContent).toContain('Google 地圖具名足湯');
  });
  it('uses the verified Magatama Bridge footbath pin for directions', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const card = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-card')).find(item => item.querySelector('h3')?.textContent?.includes('玉造温泉街足湯'))!;
    const bath = Array.from(card.querySelectorAll<HTMLElement>('.on-bath-location-item')).find(item => item.querySelector('h4')?.textContent?.includes('勾玉橋'))!;
    const link = new URL(bath.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href);
    expect(link.pathname).toBe('/maps/dir/');
    expect(link.searchParams.get('destination')).toBe('35.415736772,133.009783383');
    expect(bath.textContent).toContain('標點位於勾玉橋南側');
  });
  it('shows the verified map location for the Noboribetsu natural river footbath', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const card = root.querySelector<HTMLElement>('.on-bath-card:nth-child(2)')!;
    expect(card.textContent).toContain('登別');
    const location = card.querySelector<HTMLElement>('.on-bath-location-item')!;
    expect(location.querySelector('h4')?.textContent).toContain('大湯沼川天然足湯');
    expect(new URL(location.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('42.502195,141.142945');
    expect(location.textContent).toContain('非池緣測量座標');
  });
  it('discloses when a map pin is for the venue rather than the footbath itself', () => {
    mountOnsenMap(root, new URLSearchParams());
    root.querySelector<HTMLButtonElement>('.on-tab[data-tab="baths"]')!.click();
    const yuda = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-card')).find(item => item.querySelector('h3')?.textContent?.includes('湯田温泉公共足湯'))!;
    const konkon = Array.from(yuda.querySelectorAll<HTMLElement>('.on-bath-location-item')).find(item => item.querySelector('h4')?.textContent?.includes('こんこんパーク'))!;
    expect(konkon.textContent).toContain('足湯本體未有獨立可核實標點');
    expect(new URL(konkon.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('34.16716232451865,131.4570600539446');
    const miyahama = Array.from(root.querySelectorAll<HTMLElement>('.on-bath-card')).find(item => item.querySelector('h3')?.textContent?.includes('宮浜'))!;
    expect(miyahama.textContent).toContain('Google 地圖具名足湯');
    expect(new URL(miyahama.querySelector<HTMLAnchorElement>('.on-bath-map-link')!.href).searchParams.get('destination')).toBe('宮浜べにまんさくの湯 入口足湯');
  });
  it('separates the Chinese and smaller Japanese names in onsen details', async () => {
    mountOnsenMap(root, new URLSearchParams({ area: '10:草津温泉' }));
    await vi.waitFor(() => expect(root.querySelector('.on-detail-title')).toBeTruthy(), { timeout: 5000 });
    const title = root.querySelector<HTMLElement>('.on-detail-title')!;
    expect(title.querySelector('.on-detail-title-zh')?.textContent).toBeTruthy();
    expect(title.querySelector<HTMLElement>('.on-detail-title-ja')?.lang).toBe('ja');
    expect(readFileSync('src/onsen-map.css', 'utf8')).toMatch(/\.on-detail-title-ja\{[^}]*font-size:\.72em/);
  });
  it('keeps area details concise while retaining ranking sources and videos', async () => {
    mountOnsenMap(root, new URLSearchParams({ area: '10:草津温泉' }));
    const detail = root.querySelector<HTMLElement>('.on-detail')!;
    expect(detail.querySelector('.on-characteristics')).toBeNull();
    expect(detail.querySelector('.on-ranking-context')).toBeNull();
    await vi.waitFor(() => expect(detail.textContent).toContain('排行榜與評分'), { timeout: 5000 });
    expect(detail.querySelector('.on-ranking-card a')).toBeTruthy();
    expect(detail.querySelector('.on-area-videos a')).toBeTruthy();
  });
  it('loads small directory thumbnails but keeps the original photo for details and zoom', async () => {
    const photo = ONSEN_PHOTOS.find(item => item.prefecture_code === '10' && item.name_ja === '草津温泉')!;
    mountOnsenMap(root, new URLSearchParams({ area: `${photo.prefecture_code}:${photo.name_ja}` }));
    const cardImage = root.querySelector<HTMLImageElement>('.on-photo-card img.photo');
    expect(cardImage?.getAttribute('src')).toContain('photos/onsen-thumbnails/');
    expect(cardImage?.getAttribute('src')).toMatch(/-320\.webp$/u);
    await vi.waitFor(() => expect(root.querySelector('.on-photo-detail img.photo')).toBeTruthy(), { timeout: 5000 });
    const detailImage = root.querySelector<HTMLImageElement>('.on-photo-detail img.photo')!;
    expect(detailImage.getAttribute('src')).toContain(photo.src);
    const dialog = root.querySelector<HTMLDialogElement>('.on-photo-detail .on-photo-dialog')!;
    Object.defineProperty(dialog, 'showModal', { configurable: true, value: vi.fn() });
    root.querySelector<HTMLButtonElement>('.on-photo-detail .on-photo-zoom')!.click();
    expect(dialog.querySelector<HTMLImageElement>('img')?.getAttribute('src')).toContain(photo.src);
  });
  it('shows every credited onsen photo in the detail gallery while cards keep the first image', async () => {
    const photos = onsenPhotosForArea({ prefecture_code: '10', name_ja: '草津温泉' });
    expect(photos.length).toBeGreaterThan(1);
    expect(photos[0].src).toBe('photos/extra-10-8d2fcaabe0fd.webp');
    mountOnsenMap(root, new URLSearchParams({ area: '10:草津温泉' }));
    const card = Array.from(root.querySelectorAll<HTMLElement>('.on-area-card'))
      .find(item => item.querySelector('.on-area-card-japanese')?.textContent === '草津温泉')!;
    expect(card.querySelectorAll('.on-photo-card')).toHaveLength(1);
    expect(card.querySelector<HTMLImageElement>('.on-photo-card img.photo')?.getAttribute('src')).toContain('extra-10-8d2fcaabe0fd-320.webp');
    await vi.waitFor(() => expect(root.querySelectorAll('.on-detail .on-photo-gallery .on-photo-detail')).toHaveLength(photos.length));
    const gallery = root.querySelector<HTMLElement>('.on-detail .on-photo-gallery')!;
    expect(gallery.getAttribute('aria-label')).toContain(String(photos.length));
    const figures = Array.from(gallery.querySelectorAll<HTMLElement>('.on-photo-detail'));
    expect(figures.map(figure => figure.querySelector('img.photo')?.getAttribute('src')?.split('/').pop())).toEqual(photos.map(photo => photo.src.split('/').pop()));
    for (const [index, photo] of photos.entries()) {
      const figure = figures[index];
      expect(figure.querySelector<HTMLImageElement>('img.photo')?.loading).toBe('lazy');
      expect(figure.querySelector('.on-photo-caption')?.textContent).toBe(photo.caption);
      expect(figure.querySelector('.on-photo-credit')?.textContent).toContain(photo.author);
      expect(figure.querySelector('.on-photo-credit a')?.getAttribute('href')).toBe(new URL(photo.source_url).href);
      expect(figure.querySelectorAll('.on-photo-credit a')[1]?.textContent).toBe(photo.license);
    }
  });
  it('keeps the page when a search form is submitted', () => {
    mountOnsenMap(root, new URLSearchParams());
    const event = new Event('submit', { bubbles: true, cancelable: true });
    root.querySelector<HTMLFormElement>('.on-controls')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
  it('keeps the search field accessible while removing the visible label and reset control', () => {
    mountOnsenMap(root, new URLSearchParams());
    const controls = root.querySelector<HTMLFormElement>('.on-controls')!;
    expect(controls.querySelectorAll('input')).toHaveLength(1);
    expect(controls.querySelector('label')).toBeNull();
    expect(controls.querySelector<HTMLButtonElement>('.on-search-toggle')?.getAttribute('aria-label')).toBe('顯示所有溫泉區');
    expect(controls.querySelector<HTMLInputElement>('.on-search')?.getAttribute('aria-label')).toBe('搜尋溫泉區');
    expect(controls.querySelector('.on-reset')).toBeNull();
    expect(root.querySelector('.on-status')?.classList.contains('on-status-sr-only')).toBe(true);
  });
  it('shows all hot springs from the arrow and filters when one is chosen', () => {
    mountOnsenMap(root, new URLSearchParams());
    const toggle = root.querySelector<HTMLButtonElement>('.on-search-toggle')!;
    const options = root.querySelector<HTMLElement>('.on-search-options')!;
    const search = root.querySelector<HTMLInputElement>('.on-search')!;
    expect(toggle.getAttribute('aria-label')).toBe('顯示所有溫泉區');
    expect(options.hidden).toBe(true);
    search.value = '草津';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(root.querySelector('.on-list-count')?.textContent).not.toBe('79 / 79個');
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(options.hidden).toBe(false);
    expect(options.querySelectorAll('.on-search-option')).toHaveLength(79);
    const choice = options.querySelector<HTMLButtonElement>('.on-search-option')!;
    choice.click();
    expect(search.value).not.toBe('');
    expect(options.hidden).toBe(true);
    expect(root.querySelector('.on-status')?.textContent).toContain('1 個溫泉區');
  });
  it('moves to a prefecture even when its onsen have no verified coordinates', () => {
    mountOnsenMap(root, new URLSearchParams());
    const fit = vi.spyOn(L.Map.prototype, 'fitBounds');
    root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!.click();
    root.querySelector<HTMLButtonElement>('[data-pref-code="11"]')!.click();
    expect(fit).toHaveBeenCalled();
    expect(root.querySelector('.on-status')?.textContent).toContain('2 個溫泉區');
    expect(root.querySelector('.pa-picker-toggle img')).toBeTruthy();
  });
  it('keeps map attribution linked in a short strip without a resize grip', () => {
    mountOnsenMap(root, new URLSearchParams());
    const attribution = root.querySelector<HTMLElement>('.leaflet-control-attribution')!;
    expect(attribution.textContent).toContain('OpenStreetMap');
    expect(attribution.querySelector('a[href="https://www.openstreetmap.org/copyright"]')).toBeTruthy();
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toMatch(/\.ma-map-page \.on-map \.leaflet-control-attribution\{[^}]*font-size:9px/s);
    expect(css).toMatch(/\.ma-map-page \.on-map \.leaflet-control-attribution a\{[^}]*min-height:0!important/s);
    expect(css).not.toContain('on-map-resize-handle');
    expect(css).not.toContain('bottom:48px');
  });
});
