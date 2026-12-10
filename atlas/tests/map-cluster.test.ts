// @vitest-environment jsdom
import L from 'leaflet';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { mountMap } from '../src/map-page';
import { clusterCameras } from '../src/map-cluster';
import { createClusterYoutubePreview } from '../src/map-cluster-preview';
import { setSourceMode } from '../src/memory';
import { PREFECTURES } from '../src/regions';
import type { Camera } from '../src/classify';
import type { Catalog } from '../src/catalog';

vi.hoisted(() => Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) }));
const actual: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
const gunma = PREFECTURES.find(pref => pref.code === '10')!;
const members = actual.cameras.filter(camera => !camera.hidden && camera.prefectureJa === '群馬県' && camera.longitude === 138.596127);
const video = members[0];
let root: HTMLElement;
let maps: MockInstance<typeof L.map>;
let clusters: MockInstance<typeof L.markerClusterGroup>;
beforeEach(() => {
  localStorage.clear(); history.replaceState({}, '', '/map/kanto?pref=10');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(Error('boundary offline'))));
  maps = vi.spyOn(L, 'map'); clusters = vi.spyOn(L, 'markerClusterGroup');
});
afterEach(async () => {
  root.replaceChildren(); await Promise.resolve(); root.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});
function map(): L.Map { return maps.mock.results.at(-1)!.value; }
function cluster(): L.MarkerClusterGroup { return clusters.mock.results.at(-1)!.value; }
function open(id = video.id): HTMLElement {
  const marker = cluster().getLayers().find(layer => (layer as L.Marker & { cameraId?: string }).cameraId === id) as L.Marker;
  const parent = cluster().getVisibleParent(marker) as L.MarkerCluster;
  expect(parent).toBeInstanceOf(L.MarkerCluster);
  const element = parent.getElement()!;
  element.focus(); element.click();
  return element;
}
function close(): void { root.querySelector<HTMLButtonElement>('.ma-cluster-header button')!.click(); }

describe('map cluster membership', () => {
  it('uses visible catalog order, stable ID dedupe, exact membership, excluding hidden rows', () => {
    const rows = [video, { ...video, id: 'hidden', hidden: true }, members[1], video, members[2]];
    expect(clusterCameras(rows, [members[1].id, video.id, video.id, 'hidden', 'missing']).map(camera => camera.id)).toEqual([video.id, members[1].id]);
  });
});

describe('original Leaflet grouped previews', () => {
  it('opens all 14 real Gunma names and distinct inline previews in one tap, with no spiderfy, players or timers', () => {
    const spider = vi.spyOn(L.MarkerCluster.prototype, 'spiderfy');
    const intervals = vi.spyOn(globalThis, 'setInterval');
    mountMap(root, actual, 'kanto', null, gunma);
    expect(root.querySelector('.ma-boundary-count')?.textContent).toBe('18 個鏡頭');
    map().setView([video.latitude, video.longitude], 12, { animate: false });
    const before = map().getCenter(), zoom = map().getZoom();
    const opener = open();
    expect(root.querySelector('.ma-cluster-title')?.textContent).toBe('本組 14 個鏡頭');
    expect(Array.from(root.querySelectorAll('.ma-cluster-name')).map(row => row.textContent)).toEqual(members.map(camera => camera.name));
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('.ma-cluster-preview img'));
    expect(images).toHaveLength(14);
    expect(new Set(images.map(image => image.src)).size).toBe(14);
    for (const image of images) {
      expect(image.src).toMatch(/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault_live\.jpg$/);
      expect(image.referrerPolicy).toBe('no-referrer');
      expect(image.alt).toContain('鏡頭預覽');
      expect(image.loading).toBe('lazy');
    }
    expect(root.querySelectorAll('.ma-cluster-row a')).toHaveLength(14);
    expect(root.querySelector('iframe,video')).toBeNull();
    expect(spider).not.toHaveBeenCalled();
    // jsdom implements existing requestAnimationFrame scheduling with a 60Hz interval.
    expect(intervals.mock.calls.filter(([, delay]) => delay !== 1000 / 60)).toHaveLength(0);
    expect(map().getZoom()).toBe(zoom);
    close();
    expect(root.querySelector('.ma-cluster-panel')?.children).toHaveLength(0);
    expect(map().getZoom()).toBe(zoom);
    expect(map().project(map().getCenter(), zoom).distanceTo(map().project(before, zoom))).toBeLessThan(1);
    expect(document.activeElement).toBe(opener);
  });
  it.each(['all', 'kanto'] as const)('opens 2+ nearby cameras on %s map and supports Space, row arrows, Home/End and Escape', region => {
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, region, null);
    map().setView([video.latitude, video.longitude], 12, { animate: false });
    const marker = cluster().getLayers()[0] as L.Marker;
    const parent = cluster().getVisibleParent(marker) as L.MarkerCluster;
    const opener = parent.getElement()!;
    expect(opener.title).toContain('2 個鏡頭');
    opener.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
    const names = root.querySelectorAll<HTMLElement>('.ma-cluster-name');
    names[0].focus(); names[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(names[1]);
    names[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(names[0]);
    names[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(names[1]);
    names[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(root.querySelector<HTMLElement>('.ma-cluster-panel')!.hidden).toBe(true);
    expect(document.activeElement).toBe(opener);
    opener.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
    close();
  });
  it('includes nearby but nonidentical coordinates, respects filters, and does not paginate a group at 80', () => {
    const cameras = Array.from({ length: 85 }, (_, i): Camera => ({ ...video, id: `camera-${i}`, name: `鏡頭 ${i}`, latitude: video.latitude + i * .00001, category: i % 2 ? 'road' : 'tourism' }));
    mountMap(root, { cameras: [...cameras, { ...video, id: 'secret', hidden: true }, cameras[0]], doors: [] }, 'kanto', null, gunma);
    map().setView([video.latitude, video.longitude], 12, { animate: false });
    open('camera-0'); expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(85); close();
    Array.from(root.querySelectorAll<HTMLButtonElement>('.ma-filter')).find(button => button.textContent === '道路')!.click();
    open('camera-1'); expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(42);
    expect(root.querySelector('.ma-cluster-list')?.textContent).not.toContain('鏡頭 0');
  });
  it.each(['click', 'touch', 'Enter', 'Space'])('opens distant multi-prefecture members in original order with %s, without map changes', activation => {
    const second: Camera = { ...video, id: 'remote', name: '遠方鏡頭', place: '遠方地點', prefectureJa: '岩手県', prefectureZh: '岩手縣', latitude: 40, longitude: 140 };
    mountMap(root, { cameras: [video, second], doors: [] }, 'all', null);
    map().setView([38, 139], 3, { animate: false });
    const parent = cluster().getVisibleParent(cluster().getLayers()[0] as L.Marker) as L.MarkerCluster;
    const opener = parent.getElement()!;
    const before = map().getCenter(), zoom = map().getZoom();
    const fit = vi.spyOn(map(), 'fitBounds'), view = vi.spyOn(map(), 'setView');
    const spider = vi.spyOn(L.MarkerCluster.prototype, 'spiderfy');
    expect(opener.title).not.toContain('或放大位置');
    if (activation === 'Enter') opener.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    else if (activation === 'Space') opener.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    else if (activation === 'touch') cluster().fire('click', { layer: parent, originalEvent: new MouseEvent('click') });
    else opener.click();
    expect(Array.from(root.querySelectorAll<HTMLElement>('.ma-cluster-row')).map(row => row.dataset.cameraId)).toEqual([video.id, second.id]);
    expect(root.querySelector('.ma-cluster-title')).toBe(document.activeElement);
    const places = root.querySelectorAll('.ma-cluster-place');
    expect(places[0].textContent).toContain(video.prefectureZh);
    expect(places[1].textContent).toContain('岩手縣');
    expect(places[1].textContent).toContain('遠方地點');
    close();
    expect(fit).not.toHaveBeenCalled(); expect(view).not.toHaveBeenCalled(); expect(spider).not.toHaveBeenCalled();
    expect(map().getZoom()).toBe(zoom); expect(map().project(map().getCenter(), zoom).distanceTo(map().project(before, zoom))).toBeLessThan(1);
    expect(document.activeElement).toBe(opener);
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(root.querySelector('.leaflet-control-zoom-in')).not.toBeNull();
  });
  it('opens the original broad Gunma group of 16 in one activation at 320px without fitting or splitting', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
    mountMap(root, actual, 'kanto', null, gunma);
    map().setView([36.5, 138.8], 8, { animate: false });
    const marker = cluster().getLayers().find(layer => (layer as L.Marker & { cameraId?: string }).cameraId === video.id) as L.Marker;
    const parent = cluster().getVisibleParent(marker) as L.MarkerCluster;
    expect(parent.getChildCount()).toBe(16);
    const expected = clusterCameras(actual.cameras, parent.getAllChildMarkers().map(marker => (marker as L.Marker & { cameraId: string }).cameraId));
    const fit = vi.spyOn(map(), 'fitBounds'), view = vi.spyOn(map(), 'setView');
    open();
    expect(Array.from(root.querySelectorAll<HTMLElement>('.ma-cluster-row')).map(row => row.dataset.cameraId)).toEqual(expected.map(camera => camera.id));
    expect(root.querySelector('.ma-cluster-title')?.textContent).toBe('本組 16 個鏡頭');
    close(); expect(fit).not.toHaveBeenCalled(); expect(view).not.toHaveBeenCalled();
  });
  it.each([5, 6, 120])('opens all %i original members regardless of group count', count => {
    const cameras = Array.from({ length: count }, (_, i): Camera => ({ ...video, id: `count-${i}`, name: `鏡頭 ${i}`, latitude: video.latitude + i * .00001 }));
    mountMap(root, { cameras, doors: [] }, 'all', null);
    map().setView([video.latitude, video.longitude], 12, { animate: false });
    const fit = vi.spyOn(map(), 'fitBounds'), view = vi.spyOn(map(), 'setView');
    open('count-0');
    expect(Array.from(root.querySelectorAll<HTMLElement>('.ma-cluster-row')).map(row => row.dataset.cameraId)).toEqual(cameras.map(camera => camera.id));
    close(); expect(fit).not.toHaveBeenCalled(); expect(view).not.toHaveBeenCalled();
  });
  it('uses one group image consent, preserves signed original URLs and remembered official/image preferences, never counts links as previews', () => {
    const photo: Camera = { ...video, id: 'photo', name: '來源圖片', kind: 'image', embedUrl: null, pageUrl: 'https://example.jp/camera', mediaUrl: 'https://example.jp/cam.jpg?sig=keep%2Fthis', refreshSeconds: 60 };
    const remembered = { ...photo, id: 'remembered', pageUrl: 'https://enabled.jp/camera', mediaUrl: 'https://enabled.jp/cam.jpg' };
    const official = { ...photo, id: 'official', pageUrl: 'https://official.jp/camera', mediaUrl: 'https://official.jp/cam.jpg' };
    const link = { ...photo, id: 'link', kind: 'link' as const, mediaUrl: null };
    setSourceMode('enabled.jp', 'image'); setSourceMode('official.jp', 'official');
    const intervals = vi.spyOn(globalThis, 'setInterval');
    mountMap(root, { cameras: [photo, remembered, official, link], doors: [] }, 'kanto', null);
    map().setView([video.latitude, video.longitude], 12, { animate: false }); open('photo');
    expect(root.querySelectorAll('.ma-cluster-source-image')).toHaveLength(1);
    expect(root.querySelector('.ma-cluster-load-images')?.textContent).toContain('1 個');
    root.querySelector<HTMLButtonElement>('.ma-cluster-load-images')!.click();
    expect(Array.from(root.querySelectorAll<HTMLImageElement>('.ma-cluster-source-image')).map(image => image.getAttribute('src'))).toEqual([photo.mediaUrl, remembered.mediaUrl]);
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(4);
    expect(root.querySelectorAll('.ma-cluster-row a')).toHaveLength(4);
    expect(intervals).not.toHaveBeenCalled(); expect(root.querySelector('iframe')).toBeNull();
    close(); expect(root.querySelectorAll('.ma-cluster-source-image')).toHaveLength(0);
  });
  it('removes an active single-camera stream when opening a group and clears its URL selection', () => {
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, 'kanto', video.id);
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click(); expect(root.querySelector('iframe')).not.toBeNull();
    open(); expect(root.querySelector('iframe')).toBeNull();
    expect(new URL(location.href).searchParams.has('camera')).toBe(false);
  });
  it('routes small screens through the existing accessible top-layer sheet and cleans group content on remount', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); } });
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, 'kanto', null);
    map().setView([video.latitude, video.longitude], 12, { animate: false }); open();
    expect(root.querySelector('.ma-panel-host[open] .ma-cluster-panel')).not.toBeNull();
    const dialog = root.querySelector<HTMLDialogElement>('.ma-panel-host')!;
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(dialog.open).toBe(false);
    open(); mountMap(root, { cameras: [], doors: [] }, 'all', null);
    expect(root.querySelectorAll('.ma-cluster-row, .ma-cluster-preview img')).toHaveLength(0);
    const css = readFileSync('src/map-workspace.css', 'utf8');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(css).toContain('overflow-y: auto; overflow-x: hidden');
    expect(css).toContain('@media (max-width: 390px)');
  });
});

describe('snapshot source safety and finite fallback', () => {
  it('accepts only real validated video IDs, labels static fallback, and keeps source failure honest without retries/polling', () => {
    expect(createClusterYoutubePreview({ ...video, hidden: true })).toBeNull();
    expect(createClusterYoutubePreview({ ...video, embedUrl: 'https://youtube.com.evil.test/embed/abcdefghijk', pageUrl: 'javascript:alert(1)' })).toBeNull();
    const frame = createClusterYoutubePreview(video)!;
    const image = frame.querySelector<HTMLImageElement>('img')!;
    expect(image.src).toContain('/hqdefault_live.jpg');
    image.dispatchEvent(new Event('error')); expect(image.src).toContain('/hqdefault.jpg');
    expect(frame.textContent).toBe('影片封面（非即時）');
    image.dispatchEvent(new Event('error')); expect(image.src).toContain('/mqdefault.jpg');
    image.dispatchEvent(new Event('error')); expect(image.hasAttribute('src')).toBe(false);
    expect(image.hidden).toBe(true); expect(frame.textContent).toBe('未有合適實景相');
    image.dispatchEvent(new Event('error')); expect(image.hasAttribute('src')).toBe(false);
    const detached = createClusterYoutubePreview(video)!.querySelector<HTMLImageElement>('img')!;
    detached.removeAttribute('src'); detached.dispatchEvent(new Event('error'));
    expect(detached.hasAttribute('src')).toBe(false);
  });
});
