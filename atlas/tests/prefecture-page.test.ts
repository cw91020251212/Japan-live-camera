// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import type { Camera } from '../src/classify';
import type { Catalog } from '../src/catalog';
import type { Prefecture } from '../src/regions';
import { PREFECTURES } from '../src/regions';
import { OFFICIAL_GUIDE_MEDIA } from '../src/official-guide-media';
import { getLocalGuide } from '../src/local-guide-data';
import { travelAnchor } from '../src/travel-anchor';

const sources = vi.hoisted(() => ({ profile: vi.fn(), resource: vi.fn(), sights: vi.fn(), tourism: vi.fn() }));
vi.mock('../src/prefecture-profiles', () => ({ getPrefectureProfile: sources.profile }));
vi.mock('../src/prefecture-resources', () => ({ getPrefectureResource: sources.resource }));
vi.mock('../src/prefecture-sights', () => ({ getPrefectureSights: sources.sights }));
vi.mock('../src/prefecture-tourism', () => ({ getLocalTourism: sources.tourism }));
import { mountPrefecture } from '../src/prefecture-page';

const tokyo: Prefecture = { code: '13', ja: '東京都', zh: '東京都', regionId: 'kanto' };
const hiroshima: Prefecture = { code: '34', ja: '広島県', zh: '廣島縣', regionId: 'chugoku' };
const camera: Camera = {
  id: 'river / & ? 東京', name: '河畔攝影機', place: '隅田川', prefectureJa: '東京都', prefectureZh: '東京都',
  regionId: 'kanto', category: 'tourism', kind: 'image', latitude: 35.71, longitude: 139.79,
  pageUrl: 'https://example.jp/river', mediaUrl: 'https://example.jp/live.jpg', embedUrl: null,
  provider: '地方來源', refreshSeconds: 60, hidden: false,
};
const profile = { intro: '資料模組提供的旅遊介紹。', sourceUrl: 'https://official.example.jp/tourism', sourceName: '官方旅遊網站' };
const photo = { url: '/photos/tokyo.webp', alt: '東京都的當地實景', credit: '作者・CC BY-SA 4.0', creditUrl: 'https://commons.wikimedia.org/wiki/File:Tokyo.jpg', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const sights = [
  { name: '景點甲', description: '第一個景點的具體特色。', url: 'https://official.example.jp/a', sourceName: '景點甲管理方' },
  { name: '景點乙', description: '第二個景點的具體特色。', url: 'https://official.example.jp/b', sourceName: '景點乙管理方' },
];
const resource = { name: '本縣官方原站資料', provider: '本縣機構', url: 'https://official.example.jp/local-resource', note: '資料及拍攝時間見官方原站。' };
let root: HTMLElement;
const catalog = (cameras: Camera[] = [camera]): Catalog => ({ cameras, doors: [
  { id: 'national', name: '全國河川入口', regionId: 'all', category: 'weather', provider: '國土交通省', pageUrl: 'https://www.river.go.jp/', note: '全國', hidden: false },
  { id: 'regional', name: '關東入口', regionId: 'kanto', category: 'road', provider: '道路機構', pageUrl: 'https://example.jp/kanto', note: '關東', hidden: false },
] });
const mapLinks = () => Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href^="/map/"]'));
const mapLink = () => mapLinks()[0];

beforeEach(() => {
  window.history.replaceState({}, '', '/places/13?area=kanto');
  root = document.createElement('main');
  document.body.append(root);
  sources.profile.mockReset().mockReturnValue(profile);
  sources.resource.mockReset().mockReturnValue(undefined);
  sources.sights.mockReset().mockReturnValue(sights);
  sources.tourism.mockReset().mockReturnValue(undefined);
});
afterEach(() => { root.remove(); vi.clearAllMocks(); document.documentElement.removeAttribute('data-reading-size'); });

describe('prefecture tourism page with one scoped camera destination', () => {
  it.each(PREFECTURES)('$code $zh retains available real photography, sights, official guide and exactly one hero camera CTA', async pref => {
    const actualProfiles = await vi.importActual<typeof import('../src/prefecture-profiles')>('../src/prefecture-profiles');
    const actualSights = await vi.importActual<typeof import('../src/prefecture-sights')>('../src/prefecture-sights');
    const actualResources = await vi.importActual<typeof import('../src/prefecture-resources')>('../src/prefecture-resources');
    sources.profile.mockImplementation(actualProfiles.getPrefectureProfile);
    sources.sights.mockImplementation(actualSights.getPrefectureSights);
    sources.resource.mockImplementation(actualResources.getPrefectureResource);
    window.history.replaceState({}, '', `/places/${pref.code}?area=shikoku&find=%20東京%20&camera=discard&token=discard`);
    mountPrefecture(root, catalog([{ ...camera, prefectureJa: pref.ja, regionId: pref.regionId }]), pref);
    expect(PREFECTURES).toHaveLength(47);
    expect(root.querySelector('h1')?.textContent).toBe(pref.zh);
    const suppliedPhoto = actualProfiles.getPrefectureProfile(pref.code).photo;
    expect(root.querySelector('.pf-photo-image')?.getAttribute('src') ?? null).toBe(suppliedPhoto?.url ?? null);
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(pref.code === '22' ? 12 : 2);
    expect(root.querySelector('.pf-guide')?.textContent).toBe('日本政府觀光局指南 ↗');
    expect(mapLinks()).toHaveLength(1);
    const link = mapLink();
    expect(link.closest('.pf-shortcuts')).not.toBeNull();
    expect(link.closest('.pf-hero')).not.toBeNull();
    expect(link.textContent).toBe('LIVE CAM · 鏡頭 1');
    expect(link.firstElementChild?.matches('svg.pf-map-link-icon[aria-hidden="true"]')).toBe(true);
    expect(link.querySelector('.pf-map-link-label')?.textContent).toBe('LIVE CAM · 鏡頭 1');
    expect(link.getAttribute('aria-label')).toContain(pref.zh);
    expect(link.getAttribute('aria-label')).toContain('1 個可定位鏡頭');
    expect(link.getAttribute('href')).toBe(`/map/${pref.regionId}?pref=${pref.code}&area=shikoku&find=%E6%9D%B1%E4%BA%AC`);
    const shortcuts = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-shortcuts a'));
    const mascotStories = getLocalGuide(pref.code)!.items.filter(item => item.category === 'mascot');
    expect(mascotStories).toHaveLength(1);
    const mascot = mascotStories[0];
    expect(shortcuts.map(a => a.textContent)).toEqual([
      '看位置', '景點與旅遊', 'LIVE CAM · 鏡頭 1', `睇吉祥物：${mascot.title.split(/[：:]/, 1)[0]}`,
    ]);
    expect(shortcuts[0].getAttribute('href')).toBe(`/prefecture-map?pref=${pref.code}&area=shikoku&find=%E6%9D%B1%E4%BA%AC`);
    expect(shortcuts[0].getAttribute('aria-label')).toContain(pref.zh);
    expect(shortcuts[1].getAttribute('href')).toBe('#pf-sights-title');
    expect(shortcuts[2]).toBe(link);
    expect(shortcuts[3].getAttribute('href')).toBe(`#${travelAnchor('guide', mascot.title)}`);
    expect(shortcuts[3].getAttribute('aria-label')).toBe(`睇吉祥物：${mascot.title}（前往本頁故事）`);
    expect(shortcuts[3].target).toBe('');
    expect(shortcuts[3].closest('details, [hidden]')).toBeNull();
    const mascotTarget = root.querySelector(shortcuts[3].getAttribute('href')!);
    expect(mascotTarget?.matches('article.lg-item[data-mascot-story][data-travel-target]')).toBe(true);
    expect(mascotTarget?.getAttribute('aria-label')).toBe(mascot.title);
    expect(root.querySelector('.pf-cameras, .pf-camera-list, .pf-camera-poster, .pf-map-section, .pf-more, [data-camera-id]')).toBeNull();
    expect(root.querySelector('video, iframe')).toBeNull();
    expect(root.querySelector('.leaflet-container, .maplibregl-map, .pf-location-map, .pf-map-marker, svg[aria-label*="互動地圖"], [role="region"][aria-label*="互動地圖"], iframe[src*="maps.google"], iframe[src*="google.com/maps"]')).toBeNull();
    const countyMedia = OFFICIAL_GUIDE_MEDIA.filter(media => media.code === pref.code);
    expect(Array.from(root.querySelectorAll<HTMLImageElement>('.lg-official-media-load img'), image => image.getAttribute('src')))
      .toEqual(countyMedia.map(media => `https://i.ytimg.com/vi/${media.previewVideoId}/hqdefault.jpg`));
  });

  it('renders profile-provided official links and notes as safe tourism resources', () => {
    sources.profile.mockReturnValue({ ...profile, relatedLinks: [
      { label: '官方臨時公告', url: 'https://official.example.jp/notice', note: '公告內容。' },
      { label: '不安全連結', url: 'javascript:alert(1)', note: '不應顯示' },
      { label: '重複官方指南', url: profile.sourceUrl, note: '不應重複' },
      { label: '', url: 'https://official.example.jp/empty-label', note: '不應顯示' },
    ] });
    mountPrefecture(root, catalog(), tokyo);
    const notice = root.querySelector<HTMLAnchorElement>('.pf-tourism-item a[href="https://official.example.jp/notice"]');
    expect(notice?.textContent).toBe('官方臨時公告 ↗');
    expect(notice?.target).toBe('_blank');
    expect(notice?.rel).toContain('noopener');
    expect(notice?.parentElement?.textContent).toContain('公告內容。');
    expect(root.querySelectorAll('.pf-tourism-item a')).toHaveLength(2);
    expect(root.textContent).not.toContain('不安全連結');
    expect(root.textContent).not.toContain('不應重複');
    expect(root.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it('keeps Saitama original official destinations and mascot story unique after source additions', async () => {
    const actualProfiles = await vi.importActual<typeof import('../src/prefecture-profiles')>('../src/prefecture-profiles');
    const actualSights = await vi.importActual<typeof import('../src/prefecture-sights')>('../src/prefecture-sights');
    const actualResources = await vi.importActual<typeof import('../src/prefecture-resources')>('../src/prefecture-resources');
    const actualTourism = await vi.importActual<typeof import('../src/prefecture-tourism')>('../src/prefecture-tourism');
    sources.profile.mockImplementation(actualProfiles.getPrefectureProfile);
    sources.sights.mockImplementation(actualSights.getPrefectureSights);
    sources.resource.mockImplementation(actualResources.getPrefectureResource);
    sources.tourism.mockImplementation(actualTourism.getLocalTourism);
    const saitama = PREFECTURES.find(pref => pref.code === '11')!;
    window.history.replaceState({}, '', '/places/11');
    mountPrefecture(root, catalog([]), saitama);
    const originalDestinations = [
      actualProfiles.getPrefectureProfile('11').sourceUrl,
      actualTourism.getLocalTourism('11')!.url,
      actualResources.getPrefectureResource('11')!.url,
      ...actualSights.getPrefectureSights('11').map(sight => sight.url),
    ];
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]'));
    for (const destination of new Set(originalDestinations.map(url => new URL(url).href))) {
      expect(links.filter(link => link.href === destination && !link.closest('.place-location-sources')), destination).toHaveLength(1);
    }
    const mascot = getLocalGuide('11')!.items.find(item => item.category === 'mascot')!;
    const targetId = travelAnchor('guide', mascot.title);
    expect(root.querySelectorAll(`[id="${targetId}"]`)).toHaveLength(1);
    expect(root.querySelectorAll(`.pf-shortcuts a[href="#${targetId}"]`)).toHaveLength(1);
    expect(root.querySelectorAll('.pf-resource-link')).toHaveLength(1);
    expect(root.querySelector('.pf-resource-link')?.getAttribute('href')).toBe(actualResources.getPrefectureResource('11')!.url);
  });

  it('renders supplied tourism photography alongside one camera action for all 47 prefectures', () => {
    sources.profile.mockReturnValue({ ...profile, photo });
    for (const pref of PREFECTURES) {
      mountPrefecture(root, catalog([]), pref);
      expect(root.querySelector('.pf-photo-image')?.getAttribute('src')).toBe(photo.url);
      expect(root.querySelectorAll('.pf-sight')).toHaveLength(2);
      expect(root.querySelector('.pf-location-link')?.getAttribute('aria-label')).toContain(pref.zh);
      expect(mapLinks()).toHaveLength(1);
      expect(mapLink().getAttribute('aria-label')).toContain(`${pref.zh}：0 個可定位鏡頭`);
    }
  });

  it('keeps a tourism-only document flow and accessible legacy fragments on the one focusable action', () => {
    mountPrefecture(root, catalog(), tokyo);
    expect(Array.from(root.querySelector('.pf-page')!.children).map(node => node.className)).toEqual(['pf-return', 'pf-hero pf-hero-text', 'pf-tokyo-core', 'pf-sights']);
    expect(root.querySelector('.pf-intro')?.firstChild?.textContent).toBe(profile.intro);
    expect(root.querySelector('#pf-tokyo-core-title')?.textContent).toBe('東京核心：首都、政府與交通樞紐');
    expect(root.querySelectorAll('.pf-tokyo-core-item')).toHaveLength(23);
    expect(root.textContent).toContain('Busta 官方路線：東北');
    expect(root.textContent).toContain('東京鐵塔');
    expect(root.textContent).toContain('東京以前的城市名稱是江戶，不是近江');
    expect(root.textContent).toContain('內藤新宿宿場');
    expect(root.textContent).toContain('巢鴨監獄、巢鴨刑務所');
    expect(root.textContent).toContain('東京晴空塔');
    expect(root.textContent).toContain('淺草雷門');
    expect(root.textContent).toContain('台場');
    expect(root.textContent).toContain('彩虹橋');
    expect(root.textContent).toContain('橫濱及鎌倉是東京常見的近郊延伸目的地，但兩者都屬神奈川縣');
    expect(root.textContent).toContain('143 所大學');
    expect(root.textContent).toContain('箱根驛傳');
    expect(root.textContent).toContain('成田機場位於千葉縣');
    expect(root.querySelector<HTMLAnchorElement>('.pf-tokyo-core-link')?.href).toBe('https://www.gotokyo.org/en/see-and-do/history/index.html');
    expect(root.querySelector('#pf-cameras-title')).toBe(mapLink());
    expect(root.querySelector('#pf-map-title')?.contains(mapLink())).toBe(true);
    expect(root.querySelectorAll('#pf-cameras-title, #pf-map-title')).toHaveLength(2);
    expect(root.querySelector('a[href="#pf-cameras-title"], a[href="#pf-map-title"]')).toBeNull();
    mapLink().focus();
    expect(document.activeElement).toBe(mapLink());
    expect(mapLink().target).toBe('');
    expect(sources.profile).toHaveBeenCalledWith('13');
    expect(sources.sights).toHaveBeenCalledWith('13');
  });

  it('renders the five credited Tokyo core thumbnails from canonical photo data without gallery duplicates', async () => {
    const actualProfiles = await vi.importActual<typeof import('../src/prefecture-profiles')>('../src/prefecture-profiles');
    sources.profile.mockImplementation(actualProfiles.getPrefectureProfile);
    mountPrefecture(root, catalog(), tokyo);
    expect(root.querySelectorAll('.pf-tokyo-core-photo')).toHaveLength(5);
    expect(root.querySelectorAll('.pf-tokyo-core-photo .pf-extra-image')).toHaveLength(5);
    expect(root.querySelectorAll('.pf-extra-gallery .pf-extra-image')).toHaveLength(0);
    expect(root.textContent).toContain('攝影出處');
  });

  it('groups Hiroshima history by locality with three credited local thumbnails', async () => {
    const actualProfiles = await vi.importActual<typeof import('../src/prefecture-profiles')>('../src/prefecture-profiles');
    sources.profile.mockImplementation(actualProfiles.getPrefectureProfile);
    window.history.replaceState({}, '', '/places/34');
    mountPrefecture(root, catalog(), hiroshima);
    expect(root.querySelector('#pf-hiroshima-history-title')?.textContent).toBe('廣島歷史：大久野島、吳市與海事記憶');
    expect(root.querySelectorAll('.pf-hiroshima-history-item')).toHaveLength(2);
    expect(root.textContent).toContain('大久野島（兔仔島）：毒氣工廠、戰爭遺跡與和平教育');
    expect(root.textContent).toContain('貯藏庫、砲台與發電所遺跡');
    expect(root.textContent).toContain('大久野島毒氣資料館');
    expect(root.textContent).toContain('秘密大量製造毒氣武器');
    expect(root.textContent).toContain('吳市軍港、吳海軍工廠與海事歷史');
    expect(root.textContent).toContain('戰艦大和');
    expect(root.textContent).toContain('展示潛水艦');
    expect(root.textContent).toContain('吳大和博物館：1/10 戰艦大和模型');
    expect(root.querySelectorAll('.pf-hiroshima-history-photo .pf-extra-image')).toHaveLength(3);
    expect(root.textContent).toContain('攝影出處');
    expect(root.querySelectorAll('.pf-hiroshima-history-photo a.pf-extra-license')).toHaveLength(3);
  });

  it('does not render Hiroshima history on a non-Hiroshima page', () => {
    mountPrefecture(root, catalog(), tokyo);
    expect(root.querySelector('.pf-hiroshima-history')).toBeNull();
  });

  it('carries only valid cross-chapter area and trimmed find, not old map filters or camera selection', () => {
    window.history.replaceState({}, '', '/places/13?area=kansai&find=%20東京%20&pref=01&camera=old&kind=video&unsafe=discard');
    mountPrefecture(root, catalog(), tokyo);
    expect(mapLink().getAttribute('href')).toBe('/map/kanto?pref=13&area=kansai&find=%E6%9D%B1%E4%BA%AC');
    expect(root.querySelector('.pf-location-link')?.getAttribute('href')).toBe('/prefecture-map?pref=13&area=kansai&find=%E6%9D%B1%E4%BA%AC');
    expect(root.querySelector('.pf-back')?.textContent).toBe('← 返回縣名搜尋');
    expect(root.querySelector('.pf-back')?.getAttribute('href')).toBe('/?area=kansai&find=%E6%9D%B1%E4%BA%AC#regions');
  });

  it.each([
    ['', '/map/kanto?pref=13'],
    ['?area=invalid&find=%20', '/map/kanto?pref=13'],
    ['?area=%3Cscript%3E&find=%20河川%20', '/map/kanto?pref=13&find=%E6%B2%B3%E5%B7%9D'],
    ['?area=__proto__&pref=01&camera=x', '/map/kanto?pref=13'],
  ])('never invents a map area or reflects unsafe context for %s', (query, expected) => {
    window.history.replaceState({}, '', `/places/13${query}`);
    mountPrefecture(root, catalog(), tokyo);
    expect(mapLink().getAttribute('href')).toBe(expected);
    expect(root.querySelector('script')).toBeNull();
    const back = new URL(root.querySelector<HTMLAnchorElement>('.pf-back')!.href);
    expect(back.searchParams.get('area')).toBe('kanto');
  });

  it('keeps a bounded inert search and uses only the first query value', () => {
    const find = '<img src=x onerror=alert(1)>' + '東'.repeat(100);
    window.history.replaceState({}, '', `/places/13?area=north&area=kansai&find=${encodeURIComponent(` ${find} `)}&find=other`);
    mountPrefecture(root, catalog(), tokyo);
    const url = new URL(mapLink().href);
    expect([...url.searchParams.keys()]).toEqual(['pref', 'area', 'find']);
    expect(url.searchParams.get('area')).toBe('north');
    expect(url.searchParams.get('find')).toBe(find.slice(0, 64));
    expect(root.querySelector('img, script')).toBeNull();
  });

  it.each(['hokkaido', 'tohoku'] as const)('uses shared north directory return but the actual %s map route', regionId => {
    window.history.replaceState({}, '', '/places/01');
    mountPrefecture(root, catalog([]), { ...tokyo, code: '01', regionId });
    expect(root.querySelector('.pf-back')?.getAttribute('href')).toBe('/?area=north#regions');
    expect(mapLink().getAttribute('href')).toBe(`/map/${regionId}?pref=01`);
  });

  it('counts only visible, in-prefecture, in-region cameras with usable coordinates and never duplicates mapped IDs or posters', () => {
    const mapped = Array.from({ length: 14 }, (_, index) => ({ ...camera, id: `mapped-${index}`, place: `映射地點${index}`, kind: 'video' as const, embedUrl: 'https://www.youtube.com/embed/abcdefghijk' }));
    mountPrefecture(root, catalog([...mapped,
      { ...camera, id: 'hidden', hidden: true }, { ...camera, id: 'other', prefectureJa: '神奈川県' },
      { ...camera, id: 'wrong-region', regionId: 'hokkaido' },
    ]), tokyo);
    expect(mapLinks()).toHaveLength(1);
    expect(mapLink().textContent).toBe('LIVE CAM · 鏡頭 14');
    expect(root.querySelector('[data-camera-id], .pf-camera, .pf-camera-poster, .pf-more, [role="status"]')).toBeNull();
    expect(root.querySelector('img, iframe, video, a[href*="camera="]')).toBeNull();
    expect(root.textContent).not.toMatch(/映射地點|全國河川入口|關東入口/);
    expect(root.querySelector('.pf-map-marker, .pf-location-map')).toBeNull();
  });

  it('preserves all safe unlocated original-site links, without fake coordinates, posters or pagination', () => {
    const unlocated = [NaN, Infinity, 0, 51, NaN, NaN, NaN, NaN].map((latitude, index) => ({ ...camera, id: `unlocated-${index}`, latitude, place: `原站地點${index}`, pageUrl: `https://example.jp/original-${index}` }));
    unlocated.push({ ...camera, id: 'longitude', longitude: 155, place: '原站經度無效', pageUrl: 'https://example.jp/longitude' });
    mountPrefecture(root, catalog([camera, ...unlocated,
      { ...camera, id: 'unsafe', latitude: NaN, pageUrl: 'javascript:alert(1)' },
      { ...camera, id: 'missing-url', latitude: NaN, pageUrl: '' },
      { ...camera, id: 'hidden-original', latitude: NaN, hidden: true },
      { ...camera, id: 'other-original', latitude: NaN, prefectureJa: '神奈川県' },
      { ...camera, id: 'wrong-region-original', latitude: NaN, regionId: 'hokkaido' },
    ]), tokyo);
    expect(mapLink().textContent).toBe('LIVE CAM · 鏡頭 1');
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-original-list a'));
    expect(links).toHaveLength(unlocated.length);
    links.forEach((link, index) => {
      expect(link.href).toBe(unlocated[index].pageUrl);
      expect(link.target).toBe('_blank');
      expect(link.rel).toContain('noopener');
      expect(link.getAttribute('aria-label')).toBe(`${unlocated[index].place}・原站觀看（新分頁）`);
    });
    expect(root.querySelector('.pf-more, .pf-camera-poster, [data-camera-id]')).toBeNull();
    expect(mapLinks()).toHaveLength(1);
  });

  it('keeps empty counties scoped to their own map without claiming a region fallback or inventing points', () => {
    sources.resource.mockReturnValue(resource);
    mountPrefecture(root, catalog([]), tokyo);
    expect(mapLink().textContent).toBe('LIVE CAM · 鏡頭 0');
    expect(mapLink().getAttribute('aria-label')).toContain('東京都：0 個可定位鏡頭');
    expect(mapLink().getAttribute('href')).toBe('/map/kanto?pref=13&area=kanto');
    expect(root.textContent).not.toMatch(/地域參考|所屬地域|本縣鏡頭地圖|可定位地點/);
    expect(root.querySelector('.pf-original-section, .pf-map-section, .pf-map-marker, img')).toBeNull();
    expect(root.querySelectorAll('.pf-resource-link')).toHaveLength(1);
    expect(root.querySelector<HTMLAnchorElement>('.pf-resource-link')!.href).toBe(resource.url);
    expect(root.querySelector('.pf-resource')?.getAttribute('aria-label')).toBe('當地官方資源');
  });

  it('shows an original official resource at most once when already supplied by the guide or an original site', () => {
    sources.resource.mockReturnValue({ ...resource, url: profile.sourceUrl });
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-resource')).toBeNull();
    sources.resource.mockReturnValue({ ...resource, url: camera.pageUrl });
    mountPrefecture(root, catalog([{ ...camera, latitude: NaN }]), tokyo);
    expect(root.querySelector('.pf-resource')).toBeNull();
    expect(root.querySelectorAll(`a[href="${camera.pageUrl}"]`)).toHaveLength(1);
  });

  it('retains supplied sights and their official links up to the page limit, with no camera implication', () => {
    sources.sights.mockReturnValue([...sights, { ...sights[0], name: '第三景點' }]);
    mountPrefecture(root, catalog(), tokyo);
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(3);
    expect(root.querySelector('.pf-sight-description')?.textContent).toBe(sights[0].description);
    const link = root.querySelector<HTMLAnchorElement>('.pf-sight-source')!;
    expect(link.textContent).toBe(`${sights[0].name} ↗`);
    expect(link.closest('h3')).not.toBeNull();
    expect(link.href).toBe(sights[0].url);
    expect(link.getAttribute('aria-label')).toContain(sights[0].sourceName);
    expect(link.target).toBe('_blank');
    expect(root.querySelector('.pf-sights')?.textContent).not.toMatch(/鏡頭|LIVE CAM/);
  });

  it('keeps photo, source credit and license separate and survives a failed photograph', () => {
    sources.profile.mockReturnValue({ ...profile, photo });
    mountPrefecture(root, catalog(), tokyo);
    const image = root.querySelector<HTMLImageElement>('.pf-photo-image')!;
    expect(image.getAttribute('src')).toBe(photo.url);
    expect(image.alt).toBe(photo.alt);
    expect(root.querySelector('.pf-photo-credit')?.textContent).toContain(photo.credit);
    expect(root.querySelector<HTMLAnchorElement>('.pf-license')?.href).toBe(photo.licenseUrl);
    expect(root.querySelector('.pf-photo button')).toBeNull();
    image.dispatchEvent(new Event('error'));
    expect(root.querySelector('.pf-photo')).toBeNull();
    expect(root.querySelector('.pf-hero')?.classList.contains('pf-hero-text')).toBe(true);
    expect(root.querySelector('h1')?.textContent).toBe('東京都');
    expect(mapLinks()).toHaveLength(1);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'https://user:password@example.jp/', 'https://example.jp/\nunsafe', 'not a URL'])('excludes unsafe original, resource and tourism source URLs: %s', url => {
    sources.profile.mockReturnValue({ ...profile, sourceUrl: url });
    sources.resource.mockReturnValue({ ...resource, url });
    sources.sights.mockReturnValue([{ ...sights[0], url }]);
    mountPrefecture(root, catalog([{ ...camera, latitude: NaN, pageUrl: url }]), tokyo);
    expect(root.querySelector('.pf-source, .pf-intro, .pf-resource, .pf-sights, .pf-original-section')).toBeNull();
    expect(mapLinks()).toHaveLength(1);
    expect(mapLink().textContent).toBe('LIVE CAM · 鏡頭 0');
  });

  it.each(['//evil.example/photo.jpg', '/photos/../secret.jpg', '/photos/\\evil.jpg', 'http://example.jp/photo.jpg', 'javascript:alert(1)'])('does not replace rejected photography with a fabricated image: %s', url => {
    sources.profile.mockReturnValue({ ...profile, photo: { ...photo, url } });
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-photo')).toBeNull();
    expect(root.querySelector('.pf-guide')).not.toBeNull();
  });

  it('handles absent tourism inputs without inventing prose or preventing position and camera navigation', () => {
    sources.profile.mockReturnValue(undefined);
    sources.sights.mockReturnValue([]);
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-intro, .pf-photo, .pf-sights, .pf-resource')).toBeNull();
    expect(root.querySelectorAll('.pf-shortcuts a')).toHaveLength(2);
    expect(root.querySelector('.pf-location-link')?.textContent).toBe('看位置');
    expect(mapLinks()).toHaveLength(1);
    sources.profile.mockReturnValue({ ...profile, intro: '', photo: { ...photo, credit: '' } });
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-photo, .pf-intro')).toBeNull();
    expect(root.querySelector('.pf-guide')).not.toBeNull();
  });

  it('keeps supplied text inert and filters sights missing meaningful descriptions or sources', () => {
    const hostile = '<img src=x onerror="alert(1)">';
    sources.profile.mockReturnValue({ ...profile, intro: hostile });
    sources.sights.mockReturnValue([{ ...sights[0], name: hostile }, { ...sights[1], description: ' ' }, { ...sights[1], sourceName: ' ' }, { ...sights[1], name: ' ' }]);
    sources.resource.mockReturnValue({ ...resource, name: hostile });
    mountPrefecture(root, catalog([{ ...camera, latitude: NaN, place: hostile, provider: hostile }]), tokyo);
    expect(root.querySelector('.pf-intro')?.firstChild?.textContent).toBe(hostile);
    expect(root.querySelector('.pf-original-link')?.textContent).toContain(hostile);
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(1);
    expect(root.querySelector('img, script, iframe')).toBeNull();
    expect(root.querySelector('.pf-resource-link')?.textContent).toContain(hostile);
  });

  it('remounts cleanly without old original resources or multiple camera actions', () => {
    mountPrefecture(root, catalog([{ ...camera, latitude: NaN }]), tokyo);
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelectorAll('.pf-page')).toHaveLength(1);
    expect(root.querySelector('.pf-original-section')).toBeNull();
    expect(mapLinks()).toHaveLength(1);
    expect(mapLink().textContent).toBe('LIVE CAM · 鏡頭 0');
  });

  it.each([
    ['zh-Hant', '繁體中文'], ['ja', '日文'], ['en', '英文'],
  ])('shows the local official site with accurate %s language and a distinct national guide', (language, label) => {
    const hokkaido = PREFECTURES.find(pref => pref.code === '01')!;
    const url = 'https://www.visit-hokkaido.jp/tw/';
    sources.profile.mockReturnValue({ ...profile, photo });
    sources.tourism.mockReturnValue({ url, language });
    mountPrefecture(root, catalog([]), hokkaido);
    expect(sources.tourism).toHaveBeenCalledWith('01');
    const guides = Array.from(root.querySelectorAll<HTMLAnchorElement>('.pf-guide'));
    expect(guides.map(link => link.textContent)).toEqual([`北海道觀光官網（${label}） ↗`, '日本政府觀光局指南 ↗']);
    expect(guides.map(link => link.href)).toEqual([url, profile.sourceUrl]);
    for (const link of guides) {
      expect(link.target).toBe('_blank');
      expect(link.rel.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer', 'external']));
      expect(link.getAttribute('aria-label')).toBe(`${link.textContent!.replace(' ↗', '')}（新分頁）`);
      expect(link.closest('details, [hidden], .pf-hero, .pf-intro')).toBeNull();
    }
    const section = root.querySelector('.pf-sights')!;
    expect(section.previousElementSibling).toBe(root.querySelector('.pf-hero'));
    expect(root.querySelector('.pf-photo')).not.toBeNull();
    expect(root.querySelector('.pf-tourism')?.getAttribute('aria-label')).toBe('旅遊資訊');
    expect(root.querySelector('.pf-tourism-title')?.textContent).toBe('旅遊資訊');
    expect(section.querySelector('.pf-tourism')?.nextElementSibling).toBe(section.querySelector('.pf-sights-list'));
    const shortcut = root.querySelector<HTMLAnchorElement>('a[href="#pf-sights-title"]')!;
    expect(shortcut.textContent).toBe('景點與旅遊');
    expect(section.contains(root.querySelector(shortcut.getAttribute('href')!))).toBe(true);
    expect(root.querySelector('.pf-intro a, .pf-source')).toBeNull();
    expect(root.querySelectorAll(`a[href="${profile.sourceUrl}"]`)).toHaveLength(1);
    expect(mapLinks()).toHaveLength(1);
    expect(root.querySelector('.pf-photo-credit')?.textContent).toContain(photo.credit);
  });

  it.each([
    undefined, { ...profile, intro: undefined, sourceName: undefined },
    { ...profile, intro: ' ', sourceName: ' ' },
  ])('keeps visible guides and the sights shortcut when sights or introductory fields are missing: %j', input => {
    sources.profile.mockReturnValue(input);
    sources.sights.mockReturnValue(undefined);
    sources.tourism.mockReturnValue({ url: 'https://www.gotokyo.org/tc/', language: 'zh-Hant' });
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-intro, .pf-sights-list')).toBeNull();
    expect(root.querySelector('#pf-sights-title')?.textContent).toBe('旅遊資訊');
    expect(root.querySelectorAll('.pf-guide')).toHaveLength(input ? 2 : 1);
    expect(root.querySelector('.pf-guide')?.textContent).toBe('東京都觀光官網（繁體中文） ↗');
    expect(root.querySelector('.pf-guide')?.closest('details, [hidden]')).toBeNull();
    expect(root.querySelectorAll('.pf-shortcuts a')).toHaveLength(3);
    expect(mapLinks()).toHaveLength(1);
  });

  it.each([
    undefined, null, {}, { url: 'https://local.example.jp/', language: 'unknown' },
    { url: 123, language: 'ja' }, { url: 'javascript:alert(1)', language: 'ja' },
    { url: 'data:text/html,x', language: 'en' }, { url: '//evil.example/', language: 'ja' },
    { url: 'https://user:password@example.jp/', language: 'en' },
    { url: 'https://example.jp/\nunsafe', language: 'zh-Hant' },
    { url: 'https://example.jp/\\unsafe', language: 'ja' },
  ])('falls back to the safe national guide for malformed local tourism: %j', input => {
    sources.tourism.mockReturnValue(input);
    sources.sights.mockReturnValue([]);
    mountPrefecture(root, catalog([]), tokyo);
    const guides = root.querySelectorAll<HTMLAnchorElement>('.pf-guide');
    expect(guides).toHaveLength(1);
    expect(guides[0].textContent).toBe('日本政府觀光局指南 ↗');
    expect(guides[0].href).toBe(profile.sourceUrl);
    expect(root.querySelector('#pf-sights-title')?.textContent).toBe('旅遊資訊');
    expect(root.querySelector('a[href="#pf-sights-title"]')).not.toBeNull();
  });

  it('keeps the local guide if the national source is unsafe, without inventing another guide', () => {
    sources.profile.mockReturnValue({ intro: null, sourceUrl: 'javascript:alert(1)', sourceName: null });
    sources.sights.mockReturnValue({ malformed: true });
    sources.tourism.mockReturnValue({ url: 'https://local.example.jp/', language: 'ja' });
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelectorAll('.pf-guide')).toHaveLength(1);
    expect(root.querySelector('.pf-guide')?.textContent).toBe('東京都觀光官網（日文） ↗');
    expect(root.querySelector('.pf-intro, .pf-photo, .pf-sights-list')).toBeNull();
  });

  it('preserves meaningful sights and navigation when all guides are missing or malformed', () => {
    sources.profile.mockReturnValue({ intro: 12, sourceUrl: {}, sourceName: null, photo: { url: null, alt: null } });
    sources.tourism.mockReturnValue({ url: 'not a URL', language: 'en' });
    sources.sights.mockReturnValue([null, {}, { ...sights[0], description: null }, sights[1]]);
    mountPrefecture(root, catalog([]), tokyo);
    expect(root.querySelector('.pf-guide, .pf-tourism, .pf-photo, .pf-intro')).toBeNull();
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(1);
    expect(root.querySelector('.pf-sight-name')?.textContent).toBe(`${sights[1].name} ↗`);
    expect(root.querySelector('a[href="#pf-sights-title"]')).not.toBeNull();
    expect(mapLinks()).toHaveLength(1);
  });

  it('deduplicates normalized destinations across guides, credits, sights, originals and resources without removing sight text', () => {
    const url = 'https://local.example.jp/';
    sources.tourism.mockReturnValue({ url, language: 'en' });
    sources.profile.mockReturnValue({ ...profile, sourceUrl: 'https://local.example.jp', photo: { ...photo, creditUrl: url, licenseUrl: url } });
    sources.sights.mockReturnValue([{ ...sights[0], url }, { ...sights[1], url }]);
    sources.resource.mockReturnValue({ ...resource, url });
    mountPrefecture(root, catalog([{ ...camera, latitude: NaN, pageUrl: url }, { ...camera, latitude: NaN, pageUrl: url }]), tokyo);
    expect(root.querySelectorAll(`a[href="${url}"]`)).toHaveLength(1);
    expect(root.querySelector('.pf-guide')?.textContent).toBe('東京都觀光官網（英文） ↗');
    expect(root.querySelectorAll('.pf-sight')).toHaveLength(2);
    expect(root.querySelector('.pf-sights')?.textContent).toContain(sights[0].description);
    expect(root.querySelector('.pf-photo-credit')?.textContent).toContain(photo.credit);
    expect(root.querySelector('.pf-resource, .pf-original-section')).toBeNull();
    const urls = Array.from(root.querySelectorAll<HTMLAnchorElement>('a'), link => link.href);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('keeps guide layout flexible and readable without small-text or nowrap overrides at 320px', () => {
    const css = readFileSync(`${process.cwd()}/src/prefecture-page.css`, 'utf8');
    expect(css).toMatch(/\.pf-page \.pf-tourism-links \{[^}]*flex-wrap: wrap/);
    expect(css).toMatch(/\.pf-page \.pf-tourism-item \{[^}]*min-width: 0;[^}]*max-width: 100%/);
    expect(css).toMatch(/\.pf-page \.pf-guide \{[^}]*min-height: 44px;[^}]*max-width: 100%;[^}]*font-size: 1rem/);
    expect(css).toMatch(/\.pf-page :is\(a, button\) \{[^}]*overflow-wrap: anywhere/);
    expect(css).not.toMatch(/\.pf-(?:guide|tourism[^\s{]*)[^{}]*\{[^}]*white-space: nowrap/);
  });

  it('owns scoped CSS with compact phone buttons, XL wrapping and photo before prose', () => {
    const css = readFileSync(`${process.cwd()}/src/prefecture-page.css`, 'utf8');
    const source = readFileSync(`${process.cwd()}/src/prefecture-page.ts`, 'utf8');
    expect(source).toContain("import './prefecture-page.css'");
    expect(css).toContain('@media (max-width: 380px)');
    expect(css).toContain("html[data-reading-size='xl'] .pf-page");
    expect(css).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(css).toContain('min-height: 44px');
    expect(css).toMatch(/\.pf-page \.pf-shortcuts \{[^}]*flex-wrap: wrap/);
    expect(css).toMatch(/\.pf-page \.pf-photo \{[^}]*grid-row:\s*3/);
    expect(css).toMatch(/\.pf-page \.pf-intro \{[^}]*grid-row: 4/);
    expect(css).not.toMatch(/(?:html|:root)\s*\{[^}]*font-size/);
  });

  it('styles the LIVE CAM camera icon as an orange-yellow outline without changing the green button', () => {
    const css = readFileSync(`${process.cwd()}/src/prefecture-page.css`, 'utf8');
    expect(css).toMatch(/\.pf-page \.pf-map-link-icon\s*\{[^}]*fill:\s*none/i);
    expect(css).toMatch(/\.pf-page \.pf-map-link-icon\s*\{[^}]*stroke:\s*#ffb300/i);
    expect(css).toMatch(/\.pf-page \.pf-map-link-icon\s*\{[^}]*stroke-width:\s*2/i);
    expect(css).toMatch(/\.pf-page \.pf-map-link\s*\{[^}]*background:\s*var\(--pf-green\)/);
  });
});
