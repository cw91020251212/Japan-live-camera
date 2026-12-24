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
const members = actual.cameras.filter(camera => !camera.hidden && camera.prefectureJa === '群馬県' && camera.latitude === 36.620711 && camera.longitude === 138.596127);
const video = members[0];
let root: HTMLElement;
let maps: MockInstance<typeof L.map>;
let layerGroups: MockInstance<typeof L.layerGroup>;
beforeEach(() => {
  localStorage.clear(); history.replaceState({}, '', '/map/kanto?pref=10');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(Error('boundary offline'))));
  maps = vi.spyOn(L, 'map'); layerGroups = vi.spyOn(L, 'layerGroup');
});
afterEach(async () => {
  root.replaceChildren(); await Promise.resolve(); root.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});
function map(): L.Map { return maps.mock.results.at(-1)!.value; }
function markerLayer(): L.LayerGroup { return layerGroups.mock.results.at(-1)!.value; }
function markerFor(id = video.id): L.Marker {
  return markerLayer().getLayers().find(layer => (layer as L.Marker & { cameraId?: string }).cameraId === id) as L.Marker;
}
function open(id = video.id): HTMLElement {
  const element = markerFor(id).getElement()!;
  element.focus(); element.click();
  return element;
}
function close(): void { root.querySelector<HTMLButtonElement>('.ma-cluster-header button')!.click(); }

function locationNumber(marker: L.Marker): string {
  return (marker as L.Marker & { locationNumber: string }).locationNumber;
}

describe('camera map fixed location pins', () => {
  it('dedupes camera IDs in visible catalog order when preparing same-location members', () => {
    const rows = [video, { ...video, id: 'hidden', hidden: true }, members[1], video, members[2]];
    expect(clusterCameras(rows, [members[1].id, video.id, video.id, 'hidden', 'missing']).map(camera => camera.id)).toEqual([video.id, members[1].id]);
    expect(clusterCameras(rows).map(camera => camera.id)).toEqual([video.id, members[1].id, members[2].id]);
  });

  it('uses one immutable numbered pin for the 14 cameras at the exact same source coordinate', () => {
    expect(members).toHaveLength(14);
    const mappedGunmaLocations = new Set(actual.cameras
      .filter(camera => !camera.hidden && camera.prefectureJa === gunma.ja && Number.isFinite(camera.latitude) && Number.isFinite(camera.longitude))
      .map(camera => `${camera.latitude},${camera.longitude}`));
    mountMap(root, actual, 'kanto', null, gunma);
    expect(root.querySelector('.ma-boundary-count')?.textContent).toBe(`${actual.cameras.filter(camera => !camera.hidden && camera.prefectureJa === gunma.ja).length} 個鏡頭`);
    expect(markerLayer().getLayers()).toHaveLength(mappedGunmaLocations.size);
    map().setView([video.latitude, video.longitude], 3, { animate: false });
    const marker = markerFor();
    const number = locationNumber(marker);
    const position = marker.getLatLng();
    expect(number).toMatch(/^\d{3}$/);
    expect(marker.options.title).toContain(`#${number}`);
    expect(marker.options.icon).toBeInstanceOf(L.DivIcon);
    expect((marker.options.icon as L.DivIcon).options.html).toContain(`<span>${number}</span>`);
    const markerMarkup=document.createElement('template');markerMarkup.innerHTML=(marker.options.icon as L.DivIcon).options.html as string;
    expect(markerMarkup.content.querySelector('.ma-marker-place-label')?.textContent).toBe(video.place||video.name);
    expect(marker.getElement()?.getAttribute('aria-label')).toContain(`#${number}`);
    map().setView([video.latitude, video.longitude], 12, { animate: false });
    expect(markerFor()).toBe(marker);
    expect(locationNumber(markerFor())).toBe(number);
    expect(markerFor().getLatLng()).toEqual(position);
    const opener = open();
    expect(root.querySelector('.ma-cluster-title')?.textContent).toMatch(/^#\d{3} · 此座標 14 個鏡頭$/);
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
    expect(map().getZoom()).toBeGreaterThanOrEqual(14);
    const focusedZoom=map().getZoom(),focusedCenter=map().getCenter();
    close();
    expect(root.querySelector('.ma-cluster-panel')?.children).toHaveLength(0);
    expect(map().getZoom()).toBe(focusedZoom);
    expect(map().project(map().getCenter(), focusedZoom).distanceTo(map().project(focusedCenter, focusedZoom))).toBeLessThan(1);
    expect(document.activeElement).toBe(opener);
  });

  it('keeps nearby but nonidentical source coordinates as separate pins and keeps numbers through zoom and filters', () => {
    const cameras = Array.from({ length: 4 }, (_, i): Camera => ({
      ...video, id: `camera-${i}`, name: `鏡頭 ${i}`, latitude: video.latitude + i * .00001,
      category: i % 2 ? 'road' : 'tourism',
    }));
    mountMap(root, { cameras: [...cameras, { ...video, id: 'secret', hidden: true }], doors: [] }, 'all', null);
    expect(markerLayer().getLayers()).toHaveLength(4);
    const before = new Map(markerLayer().getLayers().map(layer => {
      const marker = layer as L.Marker & { cameraId: string };
      return [marker.cameraId, locationNumber(marker)];
    }));
    expect(new Set(before.values()).size).toBe(4);
    map().setZoom(3, { animate: false }); map().setZoom(15, { animate: false });
    expect(new Map(markerLayer().getLayers().map(layer => {
      const marker = layer as L.Marker & { cameraId: string };
      return [marker.cameraId, locationNumber(marker)];
    }))).toEqual(before);
    Array.from(root.querySelectorAll<HTMLButtonElement>('.ma-filter')).find(button => button.textContent === '道路')!.click();
    expect(markerLayer().getLayers()).toHaveLength(2);
    for (const layer of markerLayer().getLayers()) {
      const marker = layer as L.Marker & { cameraId: string };
      expect(locationNumber(marker)).toBe(before.get(marker.cameraId));
    }
    const source = readFileSync('src/map-page.ts', 'utf8');
    expect(source).not.toContain('markerClusterGroup');
    expect(source).not.toContain('MarkerCluster');
  });

  it('does not merge distant cameras; pin opens its numbered summary and list selection locates its own pin', () => {
    const near = { ...video, id: 'near', name: '近端鏡頭', latitude: 36.5, longitude: 138.5 };
    const far = { ...video, id: 'far', name: '遠端鏡頭', latitude: 40, longitude: 140 };
    mountMap(root, { cameras: [near, far], doors: [] }, 'all', null);
    expect(markerLayer().getLayers()).toHaveLength(2);
    map().setView([38, 139], 3, { animate: false });
    const nearMarker = markerFor('near'), farMarker = markerFor('far');
    expect(locationNumber(nearMarker)).not.toBe(locationNumber(farMarker));
    nearMarker.getElement()!.click();
    expect(root.querySelector<HTMLElement>('.ma-cluster-panel')?.hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('.ma-camera-card')?.hidden).toBe(true);
    const summary=nearMarker.getPopup()?.getContent() as HTMLElement;
    expect(nearMarker.getPopup()?.options.autoPan).toBe(true);
    expect(nearMarker.getPopup()?.options.autoPanPaddingTopLeft).toEqual([8, 56]);
    expect(nearMarker.getPopup()?.options.autoPanPaddingBottomRight).toEqual([56, 8]);
    expect(summary.textContent).toContain(near.place);expect(summary.textContent).toContain('查看完整鏡頭資料');
    expect(map().getZoom()).toBeGreaterThanOrEqual(14);
    expect(map().getCenter().lat).toBeCloseTo(36.5);expect(map().getCenter().lng).toBeCloseTo(138.5);
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    const row = root.querySelector<HTMLButtonElement>('.ma-result-button[aria-label*="遠端鏡頭"]')!;
    expect(row.querySelector('.ma-result-place')?.textContent).toContain(`#${locationNumber(farMarker)}`);
    row.click();
    expect(map().getZoom()).toBeGreaterThanOrEqual(14);
    expect(map().getCenter().lat).toBeCloseTo(40);
    expect(map().getCenter().lng).toBeCloseTo(140);
  });

  it('opens same-coordinate preview members from a fixed pin on desktop and mobile while retaining its focus', () => {
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, 'kanto', null);
    const pin = markerFor(members[0].id).getElement()!;
    expect(markerLayer().getLayers()).toHaveLength(1);
    expect(pin.title).toContain('2 個同座標鏡頭');
    pin.click();
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
    expect(root.querySelector('.ma-cluster-title')?.textContent).toMatch(/^#\d{3} · 此座標 2 個鏡頭$/);
    expect(map().getZoom()).toBeGreaterThanOrEqual(14);
    const focusedZoom=map().getZoom(),focusedCenter=map().getCenter();
    close();
    expect(map().getZoom()).toBe(focusedZoom);
    expect(map().project(map().getCenter(), focusedZoom).distanceTo(map().project(focusedCenter, focusedZoom))).toBeLessThan(1);
    expect(map().getCenter().lat).toBeCloseTo(members[0].latitude);expect(map().getCenter().lng).toBeCloseTo(members[0].longitude);
    expect(document.activeElement).toBe(pin);
    expect(root.querySelector('.leaflet-control-zoom-in')).not.toBeNull();
  });

  it('retains opt-in, signed source URLs and original watch links for colocated preview rows', () => {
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
    expect(intervals.mock.calls.filter(([, delay]) => typeof delay !== 'number' || Math.abs(delay - 16.67) > 0.01)).toHaveLength(0);
    expect(root.querySelector('iframe')).toBeNull();
    close(); expect(root.querySelectorAll('.ma-cluster-source-image')).toHaveLength(0);
  });

  it('removes an active single-camera stream when opening its same-coordinate member list', () => {
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, 'kanto', video.id);
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click(); expect(root.querySelector('iframe')).not.toBeNull();
    open(); expect(root.querySelector('iframe')).toBeNull();
    expect(new URL(location.href).searchParams.has('camera')).toBe(false);
  });

  it('uses the existing accessible mobile sheet for same-coordinate members and cleans content on remount', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); } });
    mountMap(root, { cameras: members.slice(0, 2), doors: [] }, 'kanto', null);
    open();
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
  it('accepts only real validated video IDs, labels static fallback, and stops after finite failures', () => {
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
