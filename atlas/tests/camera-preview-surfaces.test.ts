// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import L from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountHomeSearch } from '../src/home-search';
import { mountFeaturedCovers } from '../src/featured-covers';
import { mountMap } from '../src/map-page';
import { createCameraScenePhoto, normalizeCameraScenePhotos } from '../src/camera-scene-photos';
import { createYoutubePoster, posterVideoId } from '../src/youtube-poster';
import { createClusterYoutubePreview } from '../src/map-cluster-preview';
import { isUnavailableYoutubePreview } from '../src/youtube-preview-availability';
import { normalizeCameraPublisherPosters, publisherPosterVideoId } from '../src/camera-publisher-posters';
import type { Camera } from '../src/classify';
import type { Catalog } from '../src/catalog';

vi.hoisted(() => Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) }));
vi.mock('../data/camera-scene-photos.json', () => ({ default: [
  { ids: ['local-link', 'local-image', 'local-video', 'local-invalid-video', 'local-extra'], file: 'reviewed-aerial.webp',
    caption: '現地航拍，與鏡頭視角不同；不是即時畫面。', kind: 'aerial', author: 'Reviewed author',
    license: 'CC BY 4.0', source: 'https://commons.wikimedia.org/wiki/File:Reviewed.webp',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
] }));
const link: Camera = {
  id: 'local-link', name: '河畔鏡頭', place: '河畔', provider: '河川機構',
  prefectureJa: '東京都', prefectureZh: '東京都', regionId: 'kanto', category: 'tourism',
  latitude: 35.7, longitude: 139.7, kind: 'link', pageUrl: 'https://example.jp/camera?sig=keep%2Fthis',
  mediaUrl: null, embedUrl: null, refreshSeconds: null, hidden: false,
};
const image: Camera = { ...link, id: 'local-image', kind: 'image', mediaUrl: 'https://example.jp/signed.jpg?sig=keep%2Fthis' };
const video: Camera = { ...link, id: 'local-video', kind: 'video', embedUrl: 'https://www.youtube.com/embed/r74OyneNmg8' };
const invalidVideo: Camera = { ...video, id: 'local-invalid-video', embedUrl: 'https://untrusted.example/embed/r74OyneNmg8' };
const cameras = [link, image, video, invalidVideo];
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear(); history.replaceState({}, '', '/');
  root = document.createElement('main'); root.className = 'home-main'; document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(window, 'open').mockImplementation(() => null);
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(Error('offline'))));
});
afterEach(async () => {
  root.replaceChildren(); await Promise.resolve(); root.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
});
const failPoster = (poster: Element) => {
  const image = poster.querySelector('img')!;
  image.dispatchEvent(new Event('error')); image.dispatchEvent(new Event('error'));
};
function assertLocal(container: Element) {
  const figure = container.querySelector('.ma-camera-scene-photo')!;
  expect(figure).not.toBeNull();
  expect(figure.querySelector('img')!.getAttribute('src')).toBe('/photos/camera-scenes/reviewed-aerial.webp');
  expect(figure.textContent).toContain('現地航拍（非鏡頭視角）');
  expect(figure.querySelectorAll('figcaption a')).toHaveLength(2);
  expect(figure.closest('a,button')).toBeNull();
  expect(container.querySelector('a a, button a, iframe, video, .ma-source-image')).toBeNull();
}
function home(catalog: Catalog = { cameras, doors: [] }) {
  root.innerHTML = '<div class="hero-wrap"><form class="spot-search"><input id="spot"></form><div class="result-box" hidden></div></div>';
  mountHomeSearch(root, catalog);
  root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('truthful reviewed photos on every existing preview entry', () => {
  it('normalizes aerial without loosening local-file, credits or exact-ID validation', () => {
    const photo = { ids: ['local-link'], file: 'reviewed-aerial.webp', kind: 'aerial', caption: '現地，非即時。',
      author: 'Author', license: 'CC BY 4.0', source: 'https://example.jp/photo', licenseUrl: 'https://example.jp/license' };
    const normalized = normalizeCameraScenePhotos([photo]);
    expect(normalized).toHaveLength(1);
    expect(createCameraScenePhoto(link, normalized)!.textContent).toContain('現地航拍（非鏡頭視角）');
    for (const invalid of [{ file: '../unsafe.webp' }, { source: 'javascript:alert(1)' }, { author: '' }, { kind: 'drone-live' }])
      expect(normalizeCameraScenePhotos([{ ...photo, ...invalid }])).toEqual([]);
    expect(createCameraScenePhoto({ ...link, hidden: true }, normalized)).toBeNull();
    for (const [kind, label] of [['scene', '場景參考相（非即時）'], ['camera', '鏡頭硬照（非即時）']])
      expect(createCameraScenePhoto(link, normalizeCameraScenePhotos([{ ...photo, kind }]))!.textContent).toContain(label);
  });
  it('reserves the actual size of each real local scene before a lazy request starts', () => {
    const rows = normalizeCameraScenePhotos(JSON.parse(readFileSync('data/camera-scene-photos.json', 'utf8')));
    const credits = JSON.parse(readFileSync('docs/camera-scene-sources.json', 'utf8')) as { file: string; width: number; height: number }[];
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const dimensions = credits.find(credit => credit.file === row.file)!;
      const img = createCameraScenePhoto({ ...link, id: row.ids[0] }, [row])!.querySelector('img')!;
      expect([img.width, img.height]).toEqual([dimensions.width, dimensions.height]);
      expect(img.loading).toBe('lazy');
    }
  });
  it('homepage full camera list shows link-only, unconsented images and invalid video local previews; dead YouTube falls back once', () => {
    home();
    const rows = root.querySelectorAll('.match-row');
    for (const index of [0, 1, 3]) assertLocal(rows[index]);
    expect(rows[2].querySelector('.ma-camera-scene-photo')).toBeNull();
    const poster = rows[2].querySelector('.yt-poster')!;
    failPoster(poster); assertLocal(rows[2]);
    expect(rows[2].querySelector('.yt-poster')).toBeNull();
    poster.dispatchEvent(new Event('youtube-poster-unavailable'));
    expect(rows[2].querySelectorAll('.ma-camera-scene-photo')).toHaveLength(1);
    expect(root.querySelector('.match-row > a')!.getAttribute('href')).toContain('camera=local-link');
    expect(window.open).not.toHaveBeenCalled();
  });
  it('shows a verified publisher-only cover in search and map results without making it a player', async () => {
    const station = { ...link, id: '36.719861,139.698204:頭部日光駅前ライブカメラ', pageUrl: 'http://www.bussanshokai.com/camera/index.shtml' };
    home({ cameras: [station], doors: [] });
    expect(root.querySelector<HTMLImageElement>('.match-row .yt-poster img')?.src).toContain('/vPV8VzYxDMM/');
    mountMap(root, { cameras: [station], doors: [] }, 'kanto', null);
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    await vi.waitFor(() => expect(root.querySelector<HTMLImageElement>('.ma-camera-result-row .yt-poster img')).not.toBeNull());
    expect(root.querySelector<HTMLImageElement>('.ma-camera-result-row .yt-poster img')?.src).toContain('/vPV8VzYxDMM/');
    expect(root.querySelector('iframe,video')).toBeNull();
  });
  it('homepage more-results and shared-query entrances retain the same local previews', () => {
    const fillers = Array.from({ length: 8 }, (_, i) => ({ ...link, id: `unbound-${i}` }));
    home({ cameras: [...fillers, { ...link, id: 'local-extra' }], doors: [] });
    expect(root.querySelector('.ma-camera-scene-photo')).toBeNull();
    root.querySelector<HTMLButtonElement>('.more-matches')!.click();
    assertLocal(root.querySelectorAll('.match-row')[8]);
    history.replaceState({}, '', '/?q=河畔');
    root.innerHTML = '<div class="hero-wrap"><form class="spot-search"><input id="spot"></form><div class="result-box" hidden></div></div>';
    mountHomeSearch(root, { cameras: [link], doors: [] }, async () => ({ searchTravel: () => [] }));
    assertLocal(root.querySelector('.match-row')!);
  });
  it('featured gallery keeps camera navigation without inserting a local photo card when a cover fails', () => {
    mountFeaturedCovers(root, { cameras: [video], doors: [] });
    const navigation = root.querySelector<HTMLAnchorElement>('.featured-cover-grid > a')!;
    const href = navigation.href;
    failPoster(navigation.querySelector('.yt-poster')!);
    expect(root.querySelector('.featured-local-cover, .featured-covers .ma-camera-scene-photo')).toBeNull();
    expect(navigation.href).toBe(href);
    expect(navigation.querySelector('.yt-poster')?.textContent).toContain('未有影片封面');
    expect(window.open).not.toHaveBeenCalled();
  });
  it('map drawer adds the same figures outside selection buttons and falls back for dead YouTube rows', async () => {
    history.replaceState({}, '', '/map/kanto');
    mountMap(root, { cameras, doors: [] }, 'kanto', null);
    expect(root.querySelector('.ma-camera-scene-photo')).toBeNull();
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    const rows = root.querySelectorAll('.ma-camera-result-row');
    await vi.waitFor(() => expect(rows[2].querySelector('.yt-poster')).not.toBeNull());
    for (const index of [0, 1, 3]) {
      await vi.waitFor(() => expect(rows[index].querySelector('.ma-camera-scene-photo')).not.toBeNull());
      assertLocal(rows[index]);
    }
    failPoster(rows[2].querySelector('.yt-poster')!);
    await vi.waitFor(() => expect(rows[2].querySelector('.ma-camera-scene-photo')).not.toBeNull());
    assertLocal(rows[2]);
    expect(rows[2].querySelector('.ma-map-poster')).toBeNull();
    rows[0].querySelector<HTMLButtonElement>('.ma-result-button')!.click();
    assertLocal(root.querySelector('.ma-media-area')!);
    expect(root.querySelector<HTMLAnchorElement>('.ma-primary-watch')!.href).toBe(link.pageUrl);
    expect(window.open).not.toHaveBeenCalled();
  });
  it('detail deep links accept aerial and retain the successful signed image after a later source error', () => {
    history.replaceState({}, '', '/map/kanto?camera=local-image');
    mountMap(root, { cameras: [image], doors: [] }, 'kanto', image.id);
    assertLocal(root.querySelector('.ma-media-area')!);
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();
    const native = root.querySelector<HTMLImageElement>('.ma-source-image')!;
    expect(native.getAttribute('src')).toBe(image.mediaUrl);
    native.dispatchEvent(new Event('load'));
    expect(root.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(true);
    native.dispatchEvent(new Event('error'));
    expect(root.querySelector<HTMLElement>('.ma-camera-scene-photo')!.hidden).toBe(true);
    expect(native.isConnected).toBe(true);
    expect(native.getAttribute('src')).toBe(image.mediaUrl);
  });
  it('local list/gallery CSS bounds thumbnails on phones and avoids inherited card styling on credit links', () => {
    const css = readFileSync('src/camera-scene-photos.css', 'utf8');
    expect(css).toContain('grid-template-columns: 8rem minmax(0, 1fr)');
    expect(css).toContain('grid-template-columns: 5.5rem minmax(0, 1fr)');
    expect(css).toContain('grid-column: 1 / -1');
    expect(css).toContain('.featured-cover-grid .ma-camera-scene-credit a');
    expect(css).toContain('max-height: 12rem');
  });
});

describe('audited bad YouTube previews never request or present gray/black covers', () => {
  it('suppresses exactly the 100 audited thumbnail IDs while preserving their official video identity', async () => {
    const source = readFileSync('src/youtube-preview-availability.ts', 'utf8');
    const ids = source.match(/`([\s\S]*?)`/)![1].trim().split(/\s+/);
    expect(new Set(ids).size).toBe(100);
    expect(isUnavailableYoutubePreview('r74OyneNmg8')).toBe(false);
    for (const id of ids) {
      expect(id).toMatch(/^[\w-]{11}$/);
      expect(isUnavailableYoutubePreview(id)).toBe(true);
      const camera = { ...video, embedUrl: `https://www.youtube.com/embed/${id}` };
      expect(posterVideoId(camera)).toBe(id);
      expect(createClusterYoutubePreview(camera)).toBeNull();
      for (const size of ['list', 'detail'] as const) {
        const preview = createYoutubePoster(camera, size)!;
        const unavailable = vi.fn(); preview.addEventListener('youtube-poster-unavailable', unavailable);
        expect(preview.querySelector('img,iframe,video')).toBeNull();
        expect(preview.textContent).toBe('未有合適實景相');
        await Promise.resolve(); expect(unavailable).toHaveBeenCalledTimes(1);
      }
    }
  });
  it.each(['Y1tPPc61i2Q', '-UsW0JsRZXM', 'fVFhLgVTtQ0'])('immediately uses local scene in home and map detail/list for audited video %s, preserving explicit playback', async id => {
    const camera = { ...video, embedUrl: `https://www.youtube.com/embed/${id}`, pageUrl: `https://www.youtube.com/watch?v=${id}` };
    home({ cameras: [camera], doors: [] });
    expect(root.querySelector('.yt-poster img')).toBeNull();
    await Promise.resolve(); assertLocal(root.querySelector('.match-row')!);
    history.replaceState({}, '', '/map/kanto');
    mountMap(root, { cameras: [camera], doors: [] }, 'kanto', camera.id);
    expect(root.querySelector('.yt-poster img')).toBeNull();
    await vi.waitFor(() => expect(root.querySelector('.ma-media-area .ma-camera-scene-photo')).not.toBeNull());
    assertLocal(root.querySelector('.ma-media-area')!);
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    await vi.waitFor(() => expect(root.querySelector('.ma-camera-result-row .ma-camera-scene-photo')).not.toBeNull());
    assertLocal(root.querySelector('.ma-camera-result-row')!);
    root.querySelector<HTMLButtonElement>('.ma-result-button')!.click();
    await Promise.resolve();
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();
    expect(root.querySelector<HTMLIFrameElement>('iframe')!.src).toContain(id);
    expect(root.querySelector<HTMLIFrameElement>('iframe')!.src).toContain('autoplay=0');
  });
  it('does not insert a photo when a featured camera poster emits the unavailable event', () => {
    mountFeaturedCovers(root, { cameras: [video], doors: [] });
    const navigation = root.querySelector<HTMLAnchorElement>('.featured-cover-grid > a')!;
    expect(navigation).toBeTruthy();
    const poster = navigation.querySelector('.yt-poster')!;
    poster.dispatchEvent(new Event('youtube-poster-unavailable'));
    expect(navigation.isConnected).toBe(true);
    expect(root.querySelector('.featured-local-cover, .featured-covers .ma-camera-scene-photo')).toBeNull();
  });
  it('does not create a fake photo where no approved local binding exists', async () => {
    home({ cameras: [{ ...video, id: 'unbound', embedUrl: 'https://www.youtube.com/embed/Y1tPPc61i2Q' }], doors: [] });
    await Promise.resolve();
    expect(root.querySelector('img,iframe,video')).toBeNull();
    expect(root.textContent).toContain('未有合適實景相');
    const css = readFileSync('src/youtube-poster.css', 'utf8');
    expect(css).toContain('.yt-poster-missing{aspect-ratio:auto;background:transparent;}');
    expect(css).toContain('.ma-map-poster-label{display:none;}');
  });
});

describe('two vetted exact-camera static publisher substitutions', () => {
  const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
  const bindings = JSON.parse(readFileSync('data/camera-publisher-posters.json', 'utf8'));
  const vetted = [
    { old: '-2E9g8flQNM', next: 'BjnW7HbGuYE', id: '35.689568,139.691717:【LIVE】東京・板橋仲宿交差点下り TOKYO LIVE CAMERA' },
    { old: 'PmdMkEqJu5A', next: 'uPRbpcXOyM4', id: '37.819095,140.562894:桃畑（福島県伊達市ライブカメラ） - YouTube' },
  ];
  it('preserves all three legacy publisher records unchanged and adds only the two vetted rows', () => {
    expect(bindings).toHaveLength(5);
    expect(bindings.slice(0, 3)).toEqual([
      { ids: ['36.719861,139.698204:頭部日光駅前ライブカメラ'], videoId: 'vPV8VzYxDMM', officialPage: 'http://www.bussanshokai.com/camera/index.shtml' },
      { ids: ['26.212365,127.680975:ライブカメラ | 【公式】ザ･ブセナテラス | 沖縄リゾートホテル'], videoId: 'VWpOgCVKoK4', officialPage: 'https://www.terrace.co.jp/busena/livecam/' },
      { ids: ['33.678188,135.348108:ライブカメラ | 白浜・白良浜まで徒歩1分｜ 【公式】白浜温泉の旅館 むさし'], videoId: 'ExxzkHh4bUY', officialPage: 'https://www.yado-musashi.co.jp/camera/' },
    ]);
    expect(normalizeCameraPublisherPosters(bindings)).toHaveLength(5);
  });
  it.each(vetted)('requests only the exact static publisher cover for $old on list, detail and group', ({ old, next, id }) => {
    const camera = catalog.cameras.find(camera => camera.id === id)!;
    const before = JSON.stringify(camera);
    const requests = vi.spyOn(HTMLImageElement.prototype, 'src', 'set');
    expect(camera.kind).toBe('video');
    expect(camera.pageUrl).toBe(`https://www.youtube.com/watch?v=${old}`);
    expect(camera.embedUrl).toBe(`https://www.youtube.com/embed/${old}`);
    expect(isUnavailableYoutubePreview(old)).toBe(true);
    expect(posterVideoId(camera)).toBe(old);
    expect(publisherPosterVideoId(camera)).toBe(next);
    for (const size of ['list', 'detail'] as const) {
      const poster = createYoutubePoster(camera, size)!;
      expect(poster.getAttribute('aria-label')).toBe('官方影片封面（非即時）');
      expect(poster.querySelector('img')!.src).toBe(`https://i.ytimg.com/vi/${next}/hqdefault.jpg`);
      expect(poster.querySelector('img')!.alt).toContain('官方影片封面（非即時）');
      failPoster(poster);
      expect(poster.querySelector('img,iframe,video,a,button')).toBeNull();
    }
    const group = createClusterYoutubePreview(camera)!;
    expect(group.querySelector('img')!.src).toBe(`https://i.ytimg.com/vi/${next}/hqdefault.jpg`);
    expect(group.textContent).toBe('官方影片封面（非即時）');
    const image = group.querySelector('img')!;
    image.dispatchEvent(new Event('error'));
    expect(image.src).toBe(`https://i.ytimg.com/vi/${next}/mqdefault.jpg`);
    image.dispatchEvent(new Event('error'));
    image.dispatchEvent(new Event('error'));
    expect(image.hasAttribute('src')).toBe(false);
    expect(group.textContent).toBe('未有合適實景相');
    expect(group.querySelector('iframe,video,a,button')).toBeNull();
    expect(requests.mock.calls.map(([url]) => url)).toEqual(Array(3).fill([
      `https://i.ytimg.com/vi/${next}/hqdefault.jpg`, `https://i.ytimg.com/vi/${next}/mqdefault.jpg`,
    ]).flat());
    expect(JSON.stringify(camera)).toBe(before);
    expect(fetch).not.toHaveBeenCalled();
  });
  it.each(vetted)('retains original $old playback and navigation through home and map list/detail', async ({ old, next, id }) => {
    const camera = catalog.cameras.find(camera => camera.id === id)!;
    home({ cameras: [camera], doors: [] });
    expect(root.querySelector<HTMLImageElement>('.match-row .yt-poster img')!.src).toContain(`/${next}/`);
    expect(new URL(root.querySelector<HTMLAnchorElement>('.match-row > a')!.href).searchParams.get('camera')).toBe(id);
    history.replaceState({}, '', `/map/${camera.regionId}`);
    mountMap(root, { cameras: [camera], doors: [] }, camera.regionId, id);
    await vi.waitFor(() => expect(root.querySelector<HTMLImageElement>('.ma-media-area .yt-poster img')).not.toBeNull());
    expect(root.querySelector<HTMLImageElement>('.ma-media-area .yt-poster img')!.src).toContain(`/${next}/`);
    expect(root.querySelector<HTMLAnchorElement>('.ma-alternate-watch')!.href).toBe(camera.pageUrl);
    root.querySelector<HTMLButtonElement>('.ma-list-toggle')!.click();
    await vi.waitFor(() => expect(root.querySelector<HTMLImageElement>('.ma-camera-result-row .yt-poster img')).not.toBeNull());
    expect(root.querySelector<HTMLImageElement>('.ma-camera-result-row .yt-poster img')!.src).toContain(`/${next}/`);
    root.querySelector<HTMLButtonElement>('.ma-result-button')!.click();
    expect(root.querySelector('iframe,video')).toBeNull();
    root.querySelector<HTMLButtonElement>('.ma-load-media')!.click();
    expect(root.querySelector<HTMLIFrameElement>('iframe')!.src).toContain(`/embed/${old}?`);
    expect(root.querySelector<HTMLIFrameElement>('iframe')!.src).toContain('autoplay=0');
    expect(window.open).not.toHaveBeenCalled();
  });
  it('uses shared static covers in an exact-coordinate map member list while keeping both original watch links', () => {
    const first = catalog.cameras.find(camera => camera.id === vetted[0].id)!;
    const second = catalog.cameras.find(camera => camera.id === vetted[1].id)!;
    const cameras = [first, { ...second, latitude: first.latitude, longitude: first.longitude }];
    const maps = vi.spyOn(L, 'map');
    const layers = vi.spyOn(L, 'layerGroup');
    mountMap(root, { cameras, doors: [] }, 'all', null);
    const map = maps.mock.results.at(-1)!.value;
    map.setView([37, 140], 3, { animate: false });
    const layer = layers.mock.results.at(-1)!.value;
    expect(layer.getLayers()).toHaveLength(1);
    (layer.getLayers()[0] as L.Marker).getElement()!.click();
    const rows = root.querySelectorAll('.ma-cluster-row');
    expect(rows).toHaveLength(2);
    vetted.forEach(({ next, old }, index) => {
      expect(rows[index].querySelector<HTMLImageElement>('.ma-cluster-preview img')!.src).toBe(`https://i.ytimg.com/vi/${next}/hqdefault.jpg`);
      expect(rows[index].querySelector('.ma-cluster-preview-note')!.textContent).toBe('官方影片封面（非即時）');
      expect(rows[index].querySelector<HTMLAnchorElement>('.ma-external')!.href).toBe(`https://www.youtube.com/watch?v=${old}`);
    });
    expect(root.querySelector('iframe,video')).toBeNull();
  });
  it('rejects same-video generic cameras, wrong pages, changed playback identities and unapproved kinds', () => {
    const camera = catalog.cameras.find(camera => camera.id === vetted[0].id)!;
    for (const changed of [{ id: 'generic' }, { pageUrl: `${camera.pageUrl}&other=1` },
      { embedUrl: 'https://www.youtube.com/embed/r74OyneNmg8' }, { hidden: true }, { kind: 'link' as const }, { kind: 'image' as const }])
      expect(publisherPosterVideoId({ ...camera, ...changed })).toBeNull();
    const binding = bindings[3];
    for (const changed of [{ originalVideoId: 'bad' }, { cameraPage: undefined }, { originalVideoId: undefined },
      { cameraPage: 'https://untrusted.example/watch?v=-2E9g8flQNM' }, { videoId: binding.originalVideoId }])
      expect(normalizeCameraPublisherPosters([{ ...binding, ...changed }])).toEqual([]);
    const available = normalizeCameraPublisherPosters([{ ...binding, originalVideoId: 'r74OyneNmg8', cameraPage: 'https://www.youtube.com/watch?v=r74OyneNmg8' }]);
    expect(publisherPosterVideoId({ ...camera, pageUrl: available[0].cameraPage!, embedUrl: 'https://www.youtube.com/embed/r74OyneNmg8' }, available)).toBeNull();
    // A local photo must not displace an explicitly vetted unavailable-video publisher cover.
    const exactLocal = normalizeCameraPublisherPosters([{ ...binding, ids: ['local-video'] }]);
    expect(publisherPosterVideoId({ ...camera, id: 'local-video' }, exactLocal)).toBe(vetted[0].next);
  });
});
