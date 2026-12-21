// @vitest-environment jsdom
import L from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { createCameraScenePhoto, normalizeCameraScenePhotos } from '../src/camera-scene-photos';
import { normalizeCameraPublisherPosters, publisherPosterVideoId } from '../src/camera-publisher-posters';
import { cameraPlaceCredit, mountMap } from '../src/map-page';
import { createClusterYoutubePreview } from '../src/map-cluster-preview';
import { setSourceMode } from '../src/memory';
import { rememberOfficialYoutube } from '../src/youtube-preference';
import type { Camera } from '../src/classify';

vi.hoisted(() => Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) }));
vi.mock('../data/camera-scene-photos.json', () => ({ default: [{
  ids: ['scene-link', 'scene-image', 'scene-official', 'scene-video'], file: 'reviewed-scene.webp',
  caption: '河畔南岸；參考相由對岸拍攝，與鏡頭角度不同。', kind: 'scene',
  author: 'Photographer', license: 'CC BY-SA 4.0',
  source: 'https://commons.wikimedia.org/wiki/File:Reviewed.webp',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
}] }));
vi.mock('../data/camera-publisher-posters.json', () => ({ default: [{
  ids: ['publisher-only', 'scene-link'], videoId: '123456789_0',
  officialPage: 'https://example.jp/camera?sig=keep%2Fthis',
}, { ids: ['http-publisher'], videoId: 'Abcdefgh_-1', officialPage: 'http://publisher.jp/camera' }] }));
const photo = {
  ids: ['exact-id'], file: 'reviewed-scene.webp', caption: '對岸望向河畔，角度不同。', kind: 'scene',
  author: 'Photographer', license: 'CC BY-SA 4.0', source: 'https://commons.wikimedia.org/wiki/File:Reviewed.webp',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
};
const link: Camera = {
  id: 'scene-link', name: '河畔鏡頭', place: '河畔', provider: '河畔',
  prefectureJa: '東京都', prefectureZh: '東京都', regionId: 'kanto', category: 'tourism',
  latitude: 35.7, longitude: 139.7, kind: 'link', pageUrl: 'https://example.jp/camera?sig=keep%2Fthis',
  mediaUrl: null, embedUrl: null, refreshSeconds: null, hidden: false,
};
const image: Camera = { ...link, id: 'scene-image', kind: 'image', mediaUrl: 'https://example.jp/cam.jpg?sig=keep%2Fthis' };
const official: Camera = { ...image, id: 'scene-official', pageUrl: 'https://official.jp/camera', mediaUrl: 'https://official.jp/cam.jpg' };
const video: Camera = { ...link, id: 'scene-video', kind: 'video', embedUrl: 'https://www.youtube.com/embed/Abcdefgh_-1' };
let root: HTMLElement;
let maps: MockInstance<typeof L.map>;
let layerGroups: MockInstance<typeof L.layerGroup>;
beforeEach(() => {
  localStorage.clear(); history.replaceState({}, '', '/map/kanto');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(window, 'open').mockImplementation(() => null);
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(Error('boundary offline'))));
  maps = vi.spyOn(L, 'map'); layerGroups = vi.spyOn(L, 'layerGroup');
});
afterEach(async () => {
  root.replaceChildren(); await Promise.resolve(); root.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
});
function openGroup(cameras: Camera[]): void {
  mountMap(root, { cameras, doors: [] }, 'kanto', null);
  const map = maps.mock.results.at(-1)!.value as L.Map;
  map.setView([link.latitude, link.longitude], 12, { animate: false });
  const layer = layerGroups.mock.results.at(-1)!.value as L.LayerGroup;
  (layer.getLayers()[0] as L.Marker).getElement()!.click();
}
function row(id: string): HTMLElement { return root.querySelector<HTMLElement>(`[data-camera-id="${id}"]`)!; }
function fail(target: Element, times = 1): void {
  for (let i = 0; i < times; i++) target.dispatchEvent(new Event('error'));
}

describe('optional verified first-party publisher covers', () => {
  const binding = { ids: ['publisher-only'], videoId: '123456789_0', officialPage: link.pageUrl };
  it('requires exact ID and original source URL, valid 11-character IDs and safe HTTP(S) official metadata URLs', () => {
    expect(normalizeCameraPublisherPosters(null)).toEqual([]);
    expect(normalizeCameraPublisherPosters([binding])).toHaveLength(1);
    for (const invalid of [{ videoId: 'short' }, { videoId: 'https://youtu.be/123456789_0' },
      { officialPage: 'javascript:alert(1)' }, { officialPage: 'https://user:pass@example.jp/' },
      { officialPage: 'https://example.jp/\nunsafe' }, { officialPage: 'ftp://example.jp/' },
      { ids: [] }, { ids: [' trimmed '] }, { ids: [1] }]) {
      expect(normalizeCameraPublisherPosters([{ ...binding, ...invalid }])).toEqual([]);
    }
    const camera = { ...link, id: 'publisher-only' };
    expect(publisherPosterVideoId(camera)).toBe('123456789_0');
    expect(publisherPosterVideoId({ ...camera, pageUrl: 'https://example.jp/camera' })).toBeNull();
    expect(publisherPosterVideoId({ ...camera, id: 'publisher-only-extra' })).toBeNull();
    expect(publisherPosterVideoId({ ...camera, hidden: true })).toBeNull();
    expect(publisherPosterVideoId({ ...camera, kind: 'image' })).toBeNull();
    expect(publisherPosterVideoId(link)).toBeNull(); // Local scene outranks a new external poster.
  });
  it('treats an original HTTP page only as exact lookup metadata and never fetches its HTML or media', () => {
    const camera = { ...link, id: 'http-publisher', pageUrl: 'http://publisher.jp/camera' };
    expect(normalizeCameraPublisherPosters([{ ...binding, officialPage: camera.pageUrl }])).toHaveLength(1);
    expect(publisherPosterVideoId(camera)).toBe('Abcdefgh_-1');
    expect(publisherPosterVideoId({ ...camera, pageUrl: 'https://publisher.jp/camera' })).toBeNull();
    const preview = createClusterYoutubePreview(camera)!;
    expect(preview.querySelector('img')!.src).toBe('https://i.ytimg.com/vi/Abcdefgh_-1/hqdefault.jpg');
    expect(preview.querySelector('iframe,video')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    fail(preview.querySelector('img')!);
    expect(preview.querySelector('img')!.src).toBe('https://i.ytimg.com/vi/Abcdefgh_-1/mqdefault.jpg');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('renders only an optional static cover for a verified link-only camera, retaining the actual original watch URL', async () => {
    const camera = { ...link, id: 'publisher-only' };
    openGroup([camera, link]);
    const item = row(camera.id);
    expect(item.querySelector<HTMLImageElement>('.ma-cluster-preview img')!.src).toBe('https://i.ytimg.com/vi/123456789_0/hqdefault.jpg');
    expect(item.textContent).toContain('官方影片封面（非即時）');
    expect(item.querySelector<HTMLAnchorElement>('.ma-external')!.href).toBe(link.pageUrl);
    expect(row(link.id).querySelector('.ma-cluster-preview')).toBeNull();
    expect(row(link.id).querySelector('img')!.getAttribute('src')).toMatch(/^\/photos\/camera-scenes\//);
    expect(root.querySelector('iframe,video')).toBeNull();
    mountMap(root, { cameras: [camera], doors: [] }, 'kanto', camera.id);
    await vi.waitFor(() => expect(root.querySelector<HTMLImageElement>('.ma-map-poster-detail img')).not.toBeNull());
    expect(root.querySelector<HTMLImageElement>('.ma-map-poster-detail img')!.src).toBe('https://i.ytimg.com/vi/123456789_0/hqdefault.jpg');
    expect(root.querySelector<HTMLAnchorElement>('.ma-primary-watch')!.href).toBe(link.pageUrl);
    expect(root.querySelector('.ma-load-media, iframe, video')).toBeNull();
  });
});

describe('reviewed camera scene schema and rendering', () => {
  it('requires explicit IDs, complete credits and safe basename WebP files and URLs', () => {
    expect(normalizeCameraScenePhotos(null)).toEqual([]);
    expect(normalizeCameraScenePhotos([photo])).toHaveLength(1);
    for (const file of ['../escape.webp', '/photo.webp', 'https://remote.jp/a.webp', 'dir/a.webp', 'a%2f.webp', 'a..webp', 'a.jpg', 'a.webp?x=1', 'a\\b.webp']) {
      expect(normalizeCameraScenePhotos([{ ...photo, file }]), file).toEqual([]);
    }
    for (const field of ['source', 'licenseUrl']) {
      for (const url of ['javascript:alert(1)', 'data:image/webp;base64,xx', '//evil.test/x', 'https://user:pass@example.jp/x', 'https://example.jp/\nunsafe']) {
        expect(normalizeCameraScenePhotos([{ ...photo, [field]: url }])).toEqual([]);
      }
    }
    for (const invalid of [{ ids: [] }, { ids: [' x'] }, { ids: [3] }, { kind: 'unknown' }, { caption: ' ' }, { author: '' }, { license: '' }]) {
      expect(normalizeCameraScenePhotos([{ ...photo, ...invalid }])).toEqual([]);
    }
  });
  it('maps only exact IDs, hides hidden cameras and deterministically keeps the first reviewed binding', () => {
    const photos = normalizeCameraScenePhotos([photo, { ...photo, ids: ['exact-id', 'second-id'], file: 'second.webp' }]);
    expect(photos.map(item => item.ids)).toEqual([['exact-id'], ['second-id']]);
    expect(createCameraScenePhoto({ ...link, id: 'exact-id-extra' }, photos)).toBeNull();
    expect(createCameraScenePhoto({ ...link, id: 'exact-id', hidden: true }, photos)).toBeNull();
    expect(createCameraScenePhoto({ ...link, id: 'exact-id' }, photos)?.querySelector('img')?.getAttribute('src')).toBe('/photos/camera-scenes/reviewed-scene.webp');
  });
  it('labels scene versus exact camera still, links author/source/license beside a lazy accessible local image', () => {
    const scene = createCameraScenePhoto(link)!;
    const img = scene.querySelector('img')!;
    expect(img.src).toContain('/photos/camera-scenes/reviewed-scene.webp');
    expect(img.loading).toBe('lazy'); expect(img.decoding).toBe('async');
    expect(img.alt).toContain('場景參考相（非即時）'); expect(img.alt).toContain('與鏡頭角度不同');
    expect(scene.querySelectorAll('figcaption p')).toHaveLength(3);
    expect(scene.textContent!.match(/非即時/g)).toHaveLength(1);
    expect(scene.textContent).toContain('參考相由對岸拍攝');
    const anchors = scene.querySelectorAll('figcaption a');
    expect(anchors).toHaveLength(2);
    expect(anchors[0].textContent).toContain('Photographer');
    expect(anchors[0].getAttribute('href')).toBe(photo.source);
    expect(anchors[1].getAttribute('href')).toBe(photo.licenseUrl);
    for (const anchor of Array.from(anchors)) expect(anchor.getAttribute('rel')).toContain('noopener');
    const still = createCameraScenePhoto(link, normalizeCameraScenePhotos([{ ...photo, ids: [link.id], kind: 'camera' }]))!;
    expect(still.textContent).toContain('鏡頭硬照（非即時）');
    expect(still.querySelectorAll('figcaption p')).toHaveLength(3);
    fail(img);
    expect(scene.querySelector('img')).toBeNull();
    expect(scene.textContent).toContain('未有合適實景相');
    expect(scene.querySelectorAll('figcaption a')).toHaveLength(2);
  });
  it('removes duplicate place/provider wording without dropping a distinct provider', () => {
    expect(cameraPlaceCredit(link)).toBe('河畔');
    expect(cameraPlaceCredit({ name: '河畔', place: ' 河畔 ', provider: '河畔' })).toBe('');
    expect(cameraPlaceCredit({ ...link, place: '東京・河畔', provider: '東京 河畔' })).toBe('東京・河畔');
    expect(cameraPlaceCredit({ ...link, provider: '河川機構' })).toBe('河畔 · 河川機構');
  });
});

describe('cluster local scene fallback', () => {
  it('shows local photos in link-only, unconsented image and offsite-preference rows before watch links without a second click or remote source load', () => {
    setSourceMode('official.jp', 'official');
    openGroup([link, image, official]);
    for (const camera of [link, image, official]) {
      const item = row(camera.id);
      const scene = item.querySelector<HTMLElement>('.ma-camera-scene-photo')!;
      expect(scene.hidden).toBe(false);
      expect(scene.compareDocumentPosition(item.querySelector('.ma-external')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(item.querySelector('img')!.getAttribute('src')).toMatch(/^\/photos\/camera-scenes\//);
      expect(item.querySelector('.ma-cluster-source-image')).toBeNull();
    }
    expect(row(link.id).querySelector<HTMLAnchorElement>('.ma-external')!.href).toBe(link.pageUrl);
    expect(root.querySelector('.ma-cluster-load-images')!.textContent).toContain('1 個');
    expect(root.querySelector('iframe, video')).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });
  it('prefers the trusted YouTube snapshot, then uses local scene only after all finite poster candidates fail', () => {
    openGroup([video, link]);
    const item = row(video.id);
    expect(item.querySelector('.ma-camera-scene-photo')).toBeNull();
    const img = item.querySelector('.ma-cluster-preview img')!;
    fail(img, 2); expect(item.querySelector('.ma-camera-scene-photo')).toBeNull();
    fail(img);
    expect(item.querySelector<HTMLElement>('.ma-cluster-preview')!.hidden).toBe(true);
    expect(item.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(false);
    expect(item.querySelector<HTMLAnchorElement>('.ma-external')!.href).toBe('https://www.youtube.com/watch?v=Abcdefgh_-1');
    expect(root.querySelector('iframe, video')).toBeNull();
    fail(img); expect(item.querySelectorAll('.ma-camera-scene-photo')).toHaveLength(1);
  });
  it('keeps consent and signed URL intact, hides scene on source-image success and restores it after source-image error', () => {
    openGroup([image, link]);
    root.querySelector<HTMLButtonElement>('.ma-cluster-load-images')!.click();
    const item = row(image.id), img = item.querySelector<HTMLImageElement>('.ma-cluster-source-image')!;
    expect(img.getAttribute('src')).toBe(image.mediaUrl);
    img.dispatchEvent(new Event('load'));
    expect(item.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(true);
    fail(img);
    expect(img.hidden).toBe(true);
    expect(item.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(false);
    expect(item.querySelectorAll('.ma-camera-scene-photo')).toHaveLength(1);
    root.querySelector<HTMLButtonElement>('.ma-cluster-header button')!.click();
    expect(root.querySelector('.ma-camera-scene-photo')).toBeNull();
  });
  it('uses the concise missing-photo message when no exact binding exists', () => {
    openGroup([{ ...link, id: 'unbound' }, link]);
    expect(row('unbound').querySelector('img')).toBeNull();
    expect(row('unbound').querySelector('.ma-cluster-preview-note')!.textContent).toBe('未有合適實景相');
  });
});

describe('individual camera local fallback', () => {
  it.each([link, image, official])('shows local reference immediately for $id, preserving image opt-in and official preferences', camera => {
    setSourceMode('official.jp', 'official');
    mountMap(root, { cameras: [camera], doors: [] }, 'kanto', camera.id);
    const preview = root.querySelector('.ma-media-area')!;
    expect(preview.firstElementChild!.classList.contains('ma-camera-scene-photo')).toBe(true);
    expect(preview.querySelector('.ma-camera-scene-photo a')).not.toBeNull();
    expect(preview.querySelector('.ma-source-image, iframe')).toBeNull();
    if (camera.id === image.id) expect(preview.querySelector('.ma-load-media')).not.toBeNull();
    if (camera.id === official.id) expect(preview.querySelector('.ma-load-media')).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
  });
  it('restores local reference after a consented detail source image fails, while keeping source URL and links', () => {
    mountMap(root, { cameras: [image], doors: [] }, 'kanto', image.id);
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();
    const img = root.querySelector<HTMLImageElement>('.ma-source-image')!;
    expect(img.getAttribute('src')).toBe(image.mediaUrl);
    img.dispatchEvent(new Event('load'));
    expect(root.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(true);
    fail(img);
    expect(root.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(false);
    expect(root.querySelector('.ma-playback-help a')).not.toBeNull();
    expect(root.querySelector('.ma-camera-scene-photo button')).toBeNull();
  });
  it.each([false, true])('restores local scene after detail YouTube poster errors, without nesting credit links in controls (official=%s)', async preferOfficial => {
    rememberOfficialYoutube(preferOfficial);
    mountMap(root, { cameras: [video], doors: [] }, 'kanto', video.id);
    expect(root.querySelector('.ma-camera-scene-photo')).toBeNull();
    await vi.waitFor(() => expect(root.querySelector<HTMLImageElement>('.ma-map-poster-detail img')).not.toBeNull());
    const img = root.querySelector('.ma-map-poster-detail img')!;
    fail(img, 2);
    expect(root.querySelector('.ma-media-area')!.firstElementChild!.classList.contains('ma-camera-scene-photo')).toBe(true);
    expect(root.querySelector('.ma-load-media .ma-camera-scene-photo, .ma-yt-direct .ma-camera-scene-photo')).toBeNull();
    expect(root.querySelector('iframe')).toBeNull();
    if (!preferOfficial) {
      root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();
      expect(root.querySelector<HTMLIFrameElement>('iframe')!.src).toContain('autoplay=0');
      fail(root.querySelector('iframe')!);
      expect(root.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(false);
    } else expect(root.querySelector<HTMLAnchorElement>('.ma-yt-direct')!.href).toBe('https://www.youtube.com/watch?v=Abcdefgh_-1');
  });
});

describe('same-route camera URL updates', () => {
  it.each([
    ['/', '/map/kanto'], ['/', '/map/kanto/'],
    ['/Japan-live-camera/atlas/', '/Japan-live-camera/atlas/map/kanto'],
    ['/Japan-live-camera/atlas/', '/Japan-live-camera/atlas/map/kanto/'],
  ])('preserves %s base and %s path across group open/close and camera selection', (base, pathname) => {
    vi.stubEnv('BASE_URL', base);
    const state = { existing: 'state' };
    history.replaceState(state, '', `${pathname}?keep=1&camera=scene-link#old`);
    const length = history.length;
    openGroup([link, image]);
    expect(location.pathname).toBe(pathname);
    expect(location.search).toBe('?keep=1');
    expect(location.hash).toBe('');
    expect(history.state).toEqual(state);
    expect(history.length).toBe(length);
    expect(row(link.id).querySelector<HTMLAnchorElement>('.ma-external')!.href).toBe(link.pageUrl);
    expect(row(link.id).querySelector('img')!.getAttribute('src')).toBe(`${base}photos/camera-scenes/reviewed-scene.webp`);
    root.querySelector<HTMLButtonElement>('.ma-cluster-header button')!.click();
    expect(location.pathname).toBe(pathname);
    expect(location.search).toBe('?keep=1');
    expect(history.state).toEqual(state);
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    root.querySelector<HTMLButtonElement>('.ma-result-button')!.click();
    expect(location.pathname).toBe(pathname);
    expect(location.search).toBe('?keep=1&camera=scene-link');
    expect(location.hash).toBe('');
    expect(history.length).toBe(length);
    expect(history.state).toEqual(state);
    expect(root.querySelector<HTMLAnchorElement>('.ma-primary-watch')!.href).toBe(link.pageUrl);
  });
});
