// @vitest-environment jsdom
import L from 'leaflet';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountMap } from '../src/map-page';
import { highlightVerifiedLocation, sourcesFor, verifiedLocationFor } from '../src/camera-verified-locations';
import type { Camera } from '../src/classify';

vi.hoisted(() => Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', { configurable: true, value: () => ({}) }));
vi.mock('../data/camera-verified-locations.json', () => ({ default: [{ ids: ['verified'], latitude: 36.2, longitude: 138.9, label: '已核實觀景地點' }] }));
const camera: Camera = { id: 'verified', name: '鏡頭一', place: '群馬', prefectureJa: '群馬県', prefectureZh: '群馬縣', regionId: 'kanto', category: 'tourism', kind: 'link', latitude: 36.5, longitude: 138.5, pageUrl: 'https://example.jp/', mediaUrl: null, embedUrl: null, provider: '來源', refreshSeconds: null, hidden: false };
let root: HTMLElement;
let map: L.Map;
let markerLayer: L.LayerGroup;
beforeEach(() => {
  localStorage.clear(); history.replaceState({}, '', '/map/kanto?q=群馬');
  root = document.createElement('main'); document.body.append(root);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(320);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(500);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const maps = vi.spyOn(L, 'map'), layers = vi.spyOn(L, 'layerGroup');
  mountMap(root, { cameras: [camera, { ...camera, id: 'unverified', name: '鏡頭二' }], doors: [] }, 'kanto', null);
  map = maps.mock.results.at(-1)!.value; markerLayer = layers.mock.results.at(-1)!.value;
  map.setView([36.5, 138.5], 10, { animate: false });
});
afterEach(async () => { root.replaceChildren(); await Promise.resolve(); root.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function open(): void {
  expect(markerLayer.getLayers()).toHaveLength(1);
  (markerLayer.getLayers()[0] as L.Marker).getElement()!.click();
}
function locate(): void { root.querySelector<HTMLButtonElement>('.ma-location-button')!.click(); }

describe('verified subject locations only', () => {
  it('fails closed for missing, invalid or ambiguous records without a camera-coordinate fallback', () => {
    expect(verifiedLocationFor('unverified')).toBeNull();
    expect(verifiedLocationFor('verified')?.latitude).toBe(36.2);
    const valid = { ids: ['a'], latitude: 35, longitude: 139, label: '地點' };
    expect(verifiedLocationFor('a', [valid])).toEqual(valid);
    for (const data of [null, [], [{ ...valid, latitude: NaN }], [{ ...valid, longitude: 181 }], [{ ...valid, label: '' }], [valid, valid]]) expect(verifiedLocationFor('a', data)).toBeNull();
  });
  it('labels #159 as a facility representative point and separates it from the camera view target', () => {
    const location = {
      ids: ['34.758086,136.232617:I.C.T ライブカメラ（平田（大山田橋））'],
      latitude: 34.7639708,
      longitude: 136.2189253,
      label: '安裝設施代表點：伊賀市役所大山田支所',
    };
    const popup = highlightVerifiedLocation(map, location).getPopup()!.getContent();
    expect(typeof popup).toBe('string');
    if (typeof popup !== 'string') return;
    expect(popup).toContain('〒518-1422 三重県伊賀市平田656番地の1');
    expect(popup).toContain('非鏡頭安裝位置');
    expect(popup).toContain('不是已核實的攝影機實際裝設點');
    expect(popup).toContain('鏡頭拍攝目標（與設施代表點不同）：服部川／大山田橋');
    expect(popup).toContain('鏡頭設置設施來源');
  });
  it('merges individually recorded source rows only when all grouped cameras share exact site coordinates', () => {
    const kyotoStation = {
      ids: [
        '35.021279,135.755635:【LIVE】京都駅八条口タクシー乗り場ライブ中継カメラ（京都市観光協会公式）／Kyoto Station Hachijo Taxi Staiotn, Kyoto Live camera - YouTube',
        '35.021279,135.755635:【LIVE】京都駅前バス乗り場ライブカメラ（京都市観光協会公式）／Kyoto Station Bus Terminal, Kyoto Live camera - YouTube',
        '35.021279,135.755635:【LIVE】🚅🇯🇵 京都駅 鉄道ライブカメラ JR東海 東海道新幹線カメラ 京都ライブカメラ ドクターイエローライブカメラ - YouTube',
      ], latitude: 34.9854583, longitude: 135.7577556, label: '京都駅（八条口・站前巴士及站內新幹線視角；單一站區代表點）',
    };
    const source = sourcesFor(kyotoStation);
    expect(source?.ids).toHaveLength(3);
    expect(source?.coordinateSources).toContain('https://ja.wikipedia.org/wiki/%E4%BA%AC%E9%83%BD%E9%A7%85');
    expect(sourcesFor({ ...kyotoStation, longitude: 135.7 })).toBeUndefined();
  });
  it('focuses the fixed group pin and adds only one optional verified row button', () => {
    const view = vi.spyOn(map, 'setView'), fit = vi.spyOn(map, 'fitBounds');
    open();
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
    expect(root.querySelectorAll('.ma-location-button')).toHaveLength(1);
    expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    expect(view).toHaveBeenCalledTimes(1);expect(view.mock.calls.at(-1)?.slice(0,2)).toEqual([[36.5,138.5],14]);expect(fit).not.toHaveBeenCalled();
    const url = location.href;
    const memoryWrite = vi.spyOn(Storage.prototype, 'setItem');
    locate();
    expect(map.getCenter().lat).toBeCloseTo(36.2); expect(map.getCenter().lng).toBeCloseTo(138.9);
    expect(map.getZoom()).toBe(14);
    expect(root.querySelectorAll('.ma-verified-location-marker')).toHaveLength(1);
    expect(map.getPane('verified-location')!.style.zIndex).toBe('690');
    expect(root.querySelector('.ma-location-controls')?.textContent).toContain('非鏡頭安裝位置');
    expect(root.querySelector('.ma-location-return')?.textContent).toBe('返回此座標 2 個鏡頭');
    expect(location.href).toBe(url); expect(memoryWrite).not.toHaveBeenCalled();
  });
  it('retains exact full group nodes, scroll and original zoom through return and keyboard Escape', () => {
    open();
    const panel = root.querySelector<HTMLElement>('.ma-cluster-panel')!;
    const row = root.querySelector<HTMLElement>('.ma-cluster-row')!;
    panel.scrollTop = 123;
    locate(); map.setZoom(13);
    root.querySelector<HTMLButtonElement>('.ma-location-return')!.click();
    expect(panel.hidden).toBe(false); expect(panel.scrollTop).toBe(123);
    expect(root.querySelector('.ma-cluster-row')).toBe(row);
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
    expect(map.getZoom()).toBe(14); expect(map.getCenter().lat).toBeCloseTo(36.5);
    expect(document.activeElement).toBe(row.querySelector('.ma-location-button'));
    expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    locate();
    root.querySelector('.ma-location-return')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(panel.hidden).toBe(false); expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    expect(root.querySelector('.ma-cluster-header button')?.textContent).toBe('返回地圖');
  });
  it('closes mobile modal only for explicit location action and restores its scroll and full snapshot', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() { this.setAttribute('open', ''); } });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() { this.removeAttribute('open'); } });
    open();
    const sheet = root.querySelector<HTMLDialogElement>('.ma-panel-host')!;
    expect(sheet.open).toBe(true); sheet.scrollTop = 234;
    locate(); expect(sheet.open).toBe(false);
    expect(root.querySelector<HTMLElement>('.ma-location-controls')!.hidden).toBe(false);
    root.querySelector<HTMLButtonElement>('.ma-location-return')!.click();
    expect(sheet.open).toBe(true); expect(sheet.scrollTop).toBe(234);
    expect(sheet.querySelectorAll('.ma-cluster-row')).toHaveLength(2);
  });
  it('clears highlight on return-to-map, filters and remount without orphan overlays', () => {
    open(); locate(); root.querySelector<HTMLButtonElement>('.ma-location-clear')!.click();
    expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    expect(root.querySelectorAll('.ma-cluster-row')).toHaveLength(0);
    expect(map.getCenter().lat).toBeCloseTo(36.5);
    open(); locate();
    root.querySelector<HTMLButtonElement>('.ma-filter')!.click();
    expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    open(); locate();
    mountMap(root, { cameras: [], doors: [] }, 'all', null);
    expect(root.querySelector('.ma-verified-location-marker')).toBeNull();
    expect(root.querySelector<HTMLElement>('.ma-location-controls')!.hidden).toBe(true);
  });
});
