// @vitest-environment jsdom
import L from 'leaflet';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { mountMap } from '../src/map-page';
import { clusterCameras, isNearbyCameraGroup } from '../src/map-cluster';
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
    expect(isNearbyCameraGroup([video], () => 0)).toBe(false);
    expect(isNearbyCameraGroup(members, () => 0)).toBe(true);
    expect(isNearbyCameraGroup(members.slice(0, 2), () => 5001)).toBe(false);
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
  it('preserves geographic zoom for distant sets rather than opening a huge regional list', () => {
    const second = { ...video, id: 'remote', latitude: 40, longitude: 140 };
    mountMap(root, { cameras: [video, second], doors: [] }, 'all', null);
    map().setView([38, 139], 3, { animate: false });
    const marker = cluster().getLayers()[0] as L.Marker;
    const parent = cluster().getVisibleParent(marker) as L.MarkerCluster;
    expect(parent).toBeInstanceOf(L.MarkerCluster);
    const fit = vi.spyOn(map(), 'fitBounds');
    parent.getElement()!.click();
    expect(fit).toHaveBeenCalledWith(parent.getBounds(), expect.objectContaining({ padding: L.point(32, 32), animate: false }));
    expect(root.querySelector<HTMLElement>('.ma-cluster-panel')!.hidden).toBe(true);
  });
  it('keeps every broad Gunma subgroup reachable at 320px before opening all 14 genuine members', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
    mountMap(root, actual, 'kanto', null, gunma);
    map().setView([36.5, 138.8], 8, { animate: false });
    const marker = cluster().getLayers().find(layer => (layer as L.Marker & { cameraId?: string }).cameraId === video.id) as L.Marker;
    const parent = cluster().getVisibleParent(marker) as L.MarkerCluster;
    expect(parent.getChildCount()).toBeGreaterThan(14);
    parent.getElement()!.click();
    expect(root.querySelector<HTMLElement>('.ma-cluster-panel')!.hidden).toBe(true);
    for (const child of parent.getAllChildMarkers()) {
      const point = map().latLngToContainerPoint(child.getLatLng());
      expect(point.x).toBeGreaterThanOrEqual(31);
      expect(point.x).toBeLessThanOrEqual(289);
      expect(point.y).toBeGreaterThanOrEqual(31);
      expect(point.y).toBeLessThanOrEqual(469);
    }
    open();
    expect(Array.from(root.querySelectorAll('.ma-cluster-row')).map(row => (row as HTMLElement).dataset.cameraId)).toEqual(members.map(camera => camera.id));
  });
  it('opens complete broad membership if a padded fit cannot make geographic zoom progress', () => {
    mountMap(root, actual, 'kanto', null, gunma);
    map().setView([36.5, 138.8], 8, { animate: false });
    vi.spyOn(map(), 'getBoundsZoom').mockReturnValue(map().getZoom());
    open();
    expect(root.querySelectorAll('.ma-cluster-row').length).toBeGreaterThan(14);
    expect(Array.from(root.querySelectorAll<HTMLElement>('.ma-cluster-row')).filter(row => members.some(camera => camera.id === row.dataset.cameraId))).toHaveLength(14);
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
    expect(frame.textContent).toBe('影片封面');
    image.dispatchEvent(new Event('error')); expect(image.src).toContain('/mqdefault.jpg');
    image.dispatchEvent(new Event('error')); expect(image.hasAttribute('src')).toBe(false);
    expect(image.hidden).toBe(true); expect(frame.textContent).toBe('預覽暫未能載入 · 看原站');
    image.dispatchEvent(new Event('error')); expect(image.hasAttribute('src')).toBe(false);
    const detached = createClusterYoutubePreview(video)!.querySelector<HTMLImageElement>('img')!;
    detached.removeAttribute('src'); detached.dispatchEvent(new Event('error'));
    expect(detached.hasAttribute('src')).toBe(false);
  });
});
