import type { Catalog } from './catalog';
import type { Camera } from './classify';
import type { Prefecture } from './regions';
import { backToDirectory, chapterOf, directoryContext, prefectureAtlasHref } from './directory-context';
import { getPrefectureProfile } from './prefecture-profiles';
import { getPrefectureResource } from './prefecture-resources';
import { getLocalTourism } from './prefecture-tourism';
import { PREFECTURE_PROFILES } from './prefecture-profiles.generated';
import { HERITAGE_DATA, heritageCountyHref, heritagePlaceHasPrefecture } from './heritage-data';
import { createExtraPhoto } from './extra-photo-render';
import { appendMascotStoryShortcuts, createLocalGuide } from './local-guide';
import { getGuideHeroTitle } from './guide-hero-links';
import { travelAnchor } from './travel-anchor';
import { bindTravelTargets, findTravelTarget, markTravelTarget } from './travel-target';
import { bindGuideInlinePhotos } from './guide-inline-photos';
import { appendPlaceLocation } from './place-locations-ui';
import { createJapaneseReading, createPronunciationPlayer, createTermPronunciationLine, getPrefecturePronunciation, stopPronunciationWithin } from './pronunciation-player';
import { createYouTubeVideoCard } from './youtube-video-card';
import {
  applyHistoryArticles,
  applySightPhoto,
  resolveExtraPhotos,
  resolvePlaceLocation,
  resolvePrefectureSights,
  resolveTermPronunciations,
} from './prefecture-slot';
import './prefecture-page.css';
import './place-location.css';
import './place-edition.css';
import './place-corners.css';
import './journal-place.css';

const CHAPTER_NAMES: Record<string, string> = { north: '北海道・東北', kanto: '關東', chubu: '中部', kansai: '關西', chugoku: '中國', shikoku: '四國', kyushu: '九州・沖繩' };

type CoreItem = { name: string; description: string; url: string; photo?: string; photos?: string[]; related?: Array<{ name: string; url: string }> };

const TOKYO_CORE: ReadonlyArray<CoreItem> = [
  { name: '東京的前身：江戶與德川家康', description: '東京以前的城市名稱是江戶，不是近江。GO TOKYO 資料指出，德川家康在 1603 年於江戶建立幕府；1868 年明治維新後，江戶改稱東京並成為日本首都，今日城市仍保留大量江戶時代文化。', url: 'https://www.gotokyo.org/en/see-and-do/history/index.html' },
  { name: '新宿名稱的由來：內藤新宿宿場', description: '新宿不是單純因為「新的住宿」而得名：甲州街道由日本橋往甲府，原有高井戶宿距離較遠，後來在內藤氏交還幕府的屋敷地設置新宿場，因此稱為「內藤新宿」，成為今日新宿地名的起源。', url: 'https://www.city.shinjuku.lg.jp/kanko/file02_00002.html' },
  { name: '池袋與巢鴨監獄舊址', description: '豐島區官方資料記載，現今 Sunshine City 一帶曾先後是巢鴨監獄、巢鴨刑務所、東京拘置所及巢鴨 Prison 舊址，1978 年改建為複合商業設施；池袋則在鐵路開通後逐步發展成大型轉乘樞紐。', url: 'https://www.city.toshima.lg.jp/296/machizukuri/toshikekaku/kekan/1902271613.html' },
  { name: '皇居與皇居東御苑', description: '皇居自 1868 年起是歷代天皇的居所，亦是天皇履行公務及舉行儀式的地方；東御苑位於皇居東側並對外開放。', url: 'https://sankan.kunaicho.go.jp/english/guide/koukyo.html', photo: '/photos/extra-13-imperial.webp' },
  { name: '國會與首都政府核心', description: '東京的首都核心不等同東京都廳：國會及中央政府機構集中於永田町、霞關一帶；國會參議院官方網站亦提供國會議事堂參觀資訊。', url: 'https://www.sangiin.go.jp/eng/index.htm' },
  { name: '東京都廳・西新宿', description: '東京都政府總部位於新宿區西新宿 2-8-1。第一本廳舍地上 48 層、第二本廳舍地上 34 層，另有東京都議會議事堂；這是東京都政府，不是日本中央政府總部。', url: 'https://www.english.metro.tokyo.lg.jp/w/000-101-000543', photo: '/photos/extra-13-government.webp' },
  { name: '新宿站與 Busta Shinjuku', description: '新宿是東京大型鐵路及跨區交通樞紐；Busta 直接連接 JR 新宿站新南口，設有高速巴士路線搜尋、班次、樓層圖及交通圖。', url: 'https://shinjuku-busterminal.co.jp/en/#routes-kanto', photo: '/photos/extra-13-shinjuku.webp' },
  { name: '富士五湖與長野方向巴士', description: '富士急官方列出新宿往河口湖約 1 小時 45 分鐘；ALPICO 官方列出新宿往長野的高速巴士。實際時間、班次及票價須以最新預約頁及路況為準。', url: 'https://bus.fujikyu.co.jp/en/highway/fujisan/shinjuku-kawaguchiko/' },
  { name: '羽田與成田航空門戶', description: '羽田是東京國際機場，較接近市中心；成田機場位於千葉縣，距離東京較遠，但有鐵路、巴士及的士等交通連接，是東京的重要國際航空門戶。', url: 'https://www.gotokyo.org/en/plan/airport-access/index.html' },
  { name: 'Busta 官方路線：關東', description: 'Busta Shinjuku 官方路線搜尋列出的代表性關東方向包括羽田、成田、東京迪士尼、千葉／新浦安、木更津／館山、御殿場／箱根，以及群馬草津、伊香保、高崎、栃木那須等；不是乘客量排名。', url: 'https://shinjuku-busterminal.co.jp/en/#routes-koshinetsu' },
  { name: 'Busta 官方路線：甲信越', description: '官方路線索引列出富士五湖／河口湖、甲府、松本、長野、白馬、上高地、諏訪／岡谷、飯田、木曾福島，以及新潟／長岡等甲信越方向。', url: 'https://shinjuku-busterminal.co.jp/en/#routes-tokai-chubu' },
  { name: 'Busta 官方路線：東海與中部', description: '官方路線索引涵蓋靜岡、濱松、名古屋、岐阜、高山、伊勢／鳥羽等東海與中部方向；班次及到站時間會按日期、營運商及路況變化。', url: 'https://shinjuku-busterminal.co.jp/en/#routes-tohoku' },
  { name: 'Busta 官方路線：東北', description: '官方路線索引列出福島、會津若松、仙台、石卷、山形、秋田、盛岡、青森及弘前等東北方向，實際班次以營運商預約頁為準。', url: 'https://shinjuku-busterminal.co.jp/en/' },
  { name: 'Busta 官方路線：關西', description: '官方高速巴士資料涵蓋京都、大阪、難波、USJ、神戶、姬路、奈良、和歌山及南紀等關西方向；部分路線途經長岡京及 USJ。', url: 'https://www.highwaybus.com/gp/inbound/index' , photo: '/photos/extra-13-busta.webp' },
  { name: '東京鐵塔', description: '東京鐵塔位於東京都港區，1958 年開業、高 333 米；建造目的包括集中電視廣播訊號、覆蓋關東平原，並以展望台及觀光收入支援營運。設計意念是超越巴黎埃菲爾鐵塔，詳情以官方歷史資料為準。', url: 'https://www.tokyotower.co.jp/en/', photo: '/photos/extra-13-tokyo-tower.webp' },
  { name: '東京晴空塔', description: '東京晴空塔位於東京都墨田區，是地上數碼廣播傳送塔；提高傳送高度以減少市中心高樓遮擋，亦兼具防災功能。', url: 'https://www.tokyo-skytree.jp/en/' },
  { name: '淺草雷門', description: '淺草雷門是東京都內的代表性歷史景點，通往淺草寺及仲見世一帶；景點位置屬東京都台東區。', url: 'https://www.senso-ji.jp/english/' },
  { name: '台場與東京灣', description: '台場是東京都港灣地區的代表性觀光與公共空間，連接彩虹橋及東京灣景觀，屬東京都內，不是近郊縣份。', url: 'https://www.gotokyo.org/en/destinations/waterfront/index.html' },
  { name: '彩虹橋', description: '彩虹橋跨越東京灣，連接東京都港區芝浦與台場方向，是東京灣交通及城市景觀的重要地標。', url: 'https://www.kouwan.metro.tokyo.lg.jp/en/' },
  { name: '東京近郊／神奈川：橫濱與鎌倉', description: '橫濱及鎌倉是東京常見的近郊延伸目的地，但兩者都屬神奈川縣，不是東京都；頁面特別分開標示，避免與東京都內景點混淆。', url: 'https://www.kanagawa-kankou.or.jp/' },
  { name: '東京都與日本代表性大學', description: '東京都 2025 年學校基本統計（大學本部所在地口徑）記錄 143 所大學：國立 11、公立 2、私立 130。代表性官方校址包括東京大學、早稻田、慶應、上智、一橋及 2024 年合併成立的東京科學大學。', url: 'https://www.toukei.metro.tokyo.lg.jp/gakkou/2025/gk25qg10000.htm' },
  { name: '箱根驛傳：東京與箱根的往返大學生接力', description: '正式名稱為「東京箱根間往復大學驛傳競走」：由大學生隊伍競逐，官方概述為東京讀賣新聞社前至箱根蘆之湖，往路 5 區、復路 5 區，合共 10 區、217.1 公里。賽事始於 1920 年，並非單程由箱根跑到東京。', url: 'https://www.hakone-ekiden.jp/about/' },
  { name: '東京鐵塔與晴空塔：廣播角色演變', description: '東京鐵塔仍保留廣播／通信及展望觀光功能；晴空塔啟用後承擔主要地上數碼廣播傳送，以更高位置改善市中心遮擋，不能簡化成東京鐵塔完全停止通信。', url: 'https://www.gov-online.go.jp/eng/publicity/book/hlj/html/202007/202007_02_en.html' },
];

const HIROSHIMA_CORE: ReadonlyArray<CoreItem> = [
  { name: '大久野島（兔仔島）：毒氣工廠、戰爭遺跡與和平教育', description: '大久野島位於竹原市，1902 年曾作芸予要塞；1929 年日本陸軍在島上秘密大量製造毒氣武器，因軍事機密一度從地圖上消失。島上仍留有貯藏庫、砲台與發電所遺跡，第二棧橋附近的發電所殘壁可從外側觀看，建築內部禁止進入。戰後按聯軍指示進行破壞與消毒，毒氣資料館於 1988 年開館，以實物、紀錄及和平學習傳承受害歷史；今日島嶼屬瀨戶內海國立公園，並以約 700 隻以上野生兔子聞名。', url: 'https://www.pref.hiroshima.lg.jp/soshiki_file/tatemonogatari/page026.html', photo: '/photos/extra-34-okunoshima.webp', related: [{ name: '大久野島毒氣資料館', url: 'https://www.takeharakankou.jp/spot/7202/' }, { name: '竹原市觀光協會・大久野島戰爭遺構', url: 'https://www.takeharakankou.jp/beginner/war-heritage-site-ohkunoshima/' }] },
  { name: '吳市軍港、吳海軍工廠與海事歷史', description: '吳市是廣島縣另一個港灣城市；明治以後發展成重要軍港，吳海軍工廠從事軍艦建造、造船及相關工業。戰艦大和於昭和 16（1941）年由吳海軍工廠建造，全長 263 米、裝備 46 cm 主砲 9 門；今日大和博物館以 1/10 比例模型及資料介紹吳的造船技術與戰時歷史，模型不是實艦。吳海自史料館展示海上自衛隊掃雷及潛水艦相關歷史，館外可見退役展示艦「秋潮」（あきしお）；它是博物館展示艦，不是現役潛艇。大久野島在竹原市、靠近忠海港，吳市則是另一個廣島縣港灣城市，兩地不是同一個地方。', url: 'https://www.city.kure.lg.jp/soshiki/67/m000050.html', photos: ['/photos/extra-34-yamato.webp', '/photos/extra-34-akishio.webp'], related: [{ name: '吳大和博物館：1/10 戰艦大和模型', url: 'https://yamato-museum.com/%E5%A4%A7%E5%92%8C%E3%83%9F%E3%83%A5%E3%83%BC%E3%83%A0%E3%81%AB%E3%81%A4%E3%81%84%E3%81%A6/10%E5%88%86%E3%81%AE1%E6%88%A6%E8%89%A6%E3%80%8C%E5%A4%A7%E5%92%8C%E3%80%8D/' }, { name: '吳海自史料館與展示潛水艦', url: 'https://www.city.kure.lg.jp/site/kure-japanheritage/nihonisan-bunkazai-yamato.html' }, { name: '廣島縣內位置區分', url: 'https://www.takeharakankou.jp/spot/7205/' }] },
];

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function externalUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function photoUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (/^\/(?!\/)/.test(value) && !/[\\\u0000-\u001f\u007f]/.test(value) && !value.split('/').includes('..')) return value;
  const url = externalUrl(value);
  return url?.startsWith('https:') ? url : null;
}

function matchesLocalPhotoUrl(photo: string, requested: string): boolean {
  return photo === requested || import.meta.env.BASE_URL + photo.slice(1) === requested;
}

function externalLink(text: string, href: string, className = 'pf-external'): HTMLAnchorElement {
  const link = element('a', className, `${text} ↗`);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer external';
  link.setAttribute('aria-label', `${text}（新分頁）`);
  return link;
}

function isLocated(camera: Camera): boolean {
  return Number.isFinite(camera.latitude) && Number.isFinite(camera.longitude)
    && camera.latitude >= 20 && camera.latitude <= 50 && camera.longitude >= 122 && camera.longitude <= 154;
}

/** A locality page: source data owns all tourism prose, photography and verified resource links. */
export function mountPrefecture(root: HTMLElement, catalog: Catalog, pref: Prefecture): void {
  const query = new URLSearchParams(window.location.search);
  const context = directoryContext(query);
  const fallback = chapterOf(pref);
  const chapter = context.get('area') || fallback;
  const backHref = backToDirectory(pref, query);
  const mapQuery = new URLSearchParams({ pref: pref.code });
  context.forEach((value, key) => mapQuery.set(key, value));
  const mapHref = `/map/${pref.regionId}?${mapQuery}`;
  const cameras = catalog.cameras.filter(camera => !camera.hidden && camera.prefectureJa === pref.ja && camera.regionId === pref.regionId);
  const located = cameras.filter(isLocated);
  const originalOnly = cameras.filter(camera => !isLocated(camera) && externalUrl(camera.pageUrl));
  const profile = getPrefectureProfile(pref.code);
  const resource = getPrefectureResource(pref.code);
  // Enrich only the matching built-in locality profile. Custom or malformed
  // profile inputs retain their own photography semantics and never inherit
  // unrelated catalogue imagery (including isolated mock-profile views).
  const canonicalProfile = PREFECTURE_PROFILES[pref.code];
  const canonicalSource = externalUrl(canonicalProfile?.sourceUrl);
  const isCanonicalProfile = Boolean(canonicalProfile && canonicalSource
    && profile?.sourceName === canonicalProfile.sourceName
    && externalUrl(profile.sourceUrl) === canonicalSource);
  const allExtraPhotos = isCanonicalProfile ? resolveExtraPhotos(pref.code) : [];
  const corePhotoUrls = pref.code === '13'
    ? new Set(TOKYO_CORE.flatMap(item => item.photo ? [item.photo] : []))
    : pref.code === '34'
      ? new Set(HIROSHIMA_CORE.flatMap(item => [item.photo, ...(item.photos ?? [])].filter((photo): photo is string => Boolean(photo))))
      : new Set<string>();
  const extraPhotos = allExtraPhotos.filter(photo => !Array.from(corePhotoUrls).some(requested => matchesLocalPhotoUrl(photo.url, requested)));
  const suppliedSights = resolvePrefectureSights(pref.code);
  const sights = (Array.isArray(suppliedSights) ? suppliedSights : []).filter(sight => sight && externalUrl(sight.url) && text(sight.name) && text(sight.description) && text(sight.sourceName)).slice(0, 12);
  const localTourism = getLocalTourism(pref.code);
  const languages = { 'zh-Hant': '繁體中文', ja: '日文', en: '英文' };
  const localUrl = externalUrl(localTourism?.url);
  const language = localTourism && Object.hasOwn(languages, localTourism.language) ? languages[localTourism.language] : null;
  const source = externalUrl(profile?.sourceUrl);
  const guides: { label: string; url: string }[] = [];
  if (localUrl && language) guides.push({ label: `${pref.zh}觀光官網（${language}）`, url: localUrl });
  if (source && !guides.some(guide => guide.url === source)) guides.push({ label: '日本政府觀光局指南', url: source });
  const linkedUrls = new Set(guides.map(guide => guide.url));
  const relatedLinks: { label: string; url: string; note: string }[] = [];
  for (const item of Array.isArray(profile?.relatedLinks) ? profile.relatedLinks : []) {
    const label = text(item?.label);
    const url = externalUrl(item?.url);
    if (!label || !url || linkedUrls.has(url)) continue;
    linkedUrls.add(url);
    relatedLinks.push({ label, url, note: text(item?.note) });
  }
  // Reserve guide destinations so repeated sight/credit/resource URLs remain text,
  // rather than adding another link to the same external page.
  const uniqueExternalLink = (label: string, href: string, className: string): HTMLAnchorElement | null => {
    if (linkedUrls.has(href)) return null;
    linkedUrls.add(href);
    return externalLink(label, href, className);
  };
  const page = element('article', 'pf-page');
  page.setAttribute('aria-labelledby', 'pf-title');

  const nav = element('nav', 'pf-return');
  nav.setAttribute('aria-label', '返回地方目錄');
  const back = element('a', 'pf-back', context.has('find') ? '← 返回縣名搜尋' : `← 返回${CHAPTER_NAMES[chapter]}目錄`);
  back.href = backHref;
  nav.append(back);
  page.append(nav);

  const hero = element('header', 'pf-hero pf-hero-text');
  const copy = element('div', 'pf-hero-copy');
  const title = element('h1', 'pf-title', pref.zh);
  markTravelTarget(title, 'pf-title');
  const titleRow = element('div', 'pf-title-row');
  titleRow.append(title);
  const countySample = getPrefecturePronunciation(pref.code);
  if (countySample) {
    const player = createPronunciationPlayer(countySample);
    if (player) { player.classList.add('pronunciation-compact'); titleRow.append(player); }
    const reading = createJapaneseReading(countySample, pref.zh);
    reading.classList.add('pf-title-reading');
    titleRow.append(reading);
  }
  copy.append(titleRow);
  const shortcuts = element('nav', 'pf-shortcuts');
  shortcuts.setAttribute('aria-label', '本縣頁面內容');
  const locationLink = element('a', 'pf-jump pf-location-link', '看位置');
  locationLink.href = prefectureAtlasHref(pref, query);
  locationLink.setAttribute('aria-label', `看位置：${pref.zh}在日本地圖的位置`);
  shortcuts.append(locationLink);
  if (sights.length || guides.length || relatedLinks.length) {
    const jumpSights = element('a', 'pf-jump', '景點與旅遊');
    jumpSights.href = '#pf-sights-title';
    shortcuts.append(jumpSights);
  }
  // Both old fragments land on the same, sole camera-map action.
  const cameraShortcut = element('span', 'pf-camera-shortcut');
  cameraShortcut.id = 'pf-map-title';
  const jumpCameras = element('a', 'pf-jump pf-map-link');
  const cameraIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  cameraIcon.setAttribute('class', 'pf-map-link-icon');
  cameraIcon.setAttribute('viewBox', '0 0 24 24');
  cameraIcon.setAttribute('aria-hidden', 'true');
  cameraIcon.setAttribute('focusable', 'false');
  const cameraShape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  cameraShape.setAttribute('d', 'M4 6.5h9.5A2.5 2.5 0 0 1 16 9v.6l5-2.8v11l-5-2.8v1.5a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 15V9A2.5 2.5 0 0 1 4 6.5Z');
  cameraIcon.append(cameraShape);
  jumpCameras.append(cameraIcon, element('span', 'pf-map-link-label', `LIVE CAM · 鏡頭 ${located.length}`));
  jumpCameras.id = 'pf-cameras-title';
  jumpCameras.href = mapHref;
  jumpCameras.setAttribute('aria-label', `LIVE CAM・${pref.zh}：${located.length} 個可定位鏡頭，開啟本縣篩選的鏡頭地圖`);
  cameraShortcut.append(jumpCameras);
  shortcuts.append(cameraShortcut);
  copy.append(shortcuts);
  if (source && text(profile?.intro)) {
    const intro = element('p', 'pf-intro', text(profile.intro));
    markTravelTarget(intro, 'travel-intro');
    copy.append(intro);
  }
  hero.append(copy);
  function keepPhotoText(caption: HTMLElement | null, insert: (note: HTMLElement) => void) {
    if (!caption) return;
    const hadFocus = caption === document.activeElement;
    const note = element('figure', 'pf-photo-text-only');
    caption.prepend(element('small', 'pf-photo-status', '相片未能顯示 · '));
    note.append(caption);
    insert(note);
    if (hadFocus) caption.focus({ preventScroll: true });
  }
  const photo = profile?.photo;
  const imageUrl = photo && text(photo.alt) && text(photo.credit) && externalUrl(photo.creditUrl) ? photoUrl(photo.url) : null;
  if (photo && imageUrl) {
    hero.classList.remove('pf-hero-text');
    const figure = element('figure', 'pf-photo');
    const image = element('img', 'pf-photo-image');
    image.src = imageUrl;
    image.alt = photo.alt;
    image.decoding = 'async';
    image.fetchPriority = 'high';
    image.referrerPolicy = 'no-referrer';
    const caption = element('figcaption', 'pf-photo-credit');
    markTravelTarget(caption, 'travel-photo-main');
    const credits = element('details', 'pf-attribution');
    credits.append(element('summary', '', '出處'), uniqueExternalLink(photo.credit, externalUrl(photo.creditUrl)!, 'pf-credit pf-external') ?? element('span', 'pf-credit', photo.credit));
    caption.append(element('span', 'pf-caption-place', photo.alt), credits);
    const license = 'licenseUrl' in photo && typeof photo.licenseUrl === 'string' ? externalUrl(photo.licenseUrl) : null;
    if (license) credits.append(' · ', uniqueExternalLink('授權', license, 'pf-license pf-external') ?? element('span', 'pf-license', '授權'));
    figure.append(image, caption);
    image.addEventListener('error', () => {
      if (figure.closest('.lg-item')) { image.remove(); return; }
      keepPhotoText(caption, note => copy.append(note));
      figure.remove(); hero.classList.add('pf-hero-text');
    }, { once: true });
    hero.append(figure);
  }
  // Keep .pf-photo-image exclusive to the pre-existing credited hero photo.
  // A new lead photo is consumed here, not rendered again in the gallery.
  const leadPhoto = !imageUrl ? extraPhotos.shift() : undefined;
  if (leadPhoto) {
    hero.classList.remove('pf-hero-text');
    const lead = createExtraPhoto(leadPhoto);
    const caption = lead.querySelector('figcaption');
    if (caption) markTravelTarget(caption, travelAnchor('photo', leadPhoto.caption));
    lead.classList.add('pf-extra-lead');
    const leadImg = lead.querySelector('img')!;
    leadImg.fetchPriority = 'high';
    leadImg.addEventListener('error', () => {
      if (lead.closest('.lg-item')) { lead.querySelector('img')?.remove(); return; }
      keepPhotoText(caption, note => copy.append(note));
      lead.remove();
      hero.classList.add('pf-hero-text');
    }, { once: true });
    hero.append(lead);
  }
  page.append(hero);

  if (pref.code === '13' || pref.code === '34') {
    const isTokyo = pref.code === '13';
    const items = isTokyo ? TOKYO_CORE : HIROSHIMA_CORE;
    const coreClass = isTokyo ? 'pf-tokyo-core' : 'pf-hiroshima-history';
    const coreId = isTokyo ? 'pf-tokyo-core-title' : 'pf-hiroshima-history-title';
    const core = element('section', coreClass);
    core.setAttribute('aria-labelledby', coreId);
    const heading = element('h2', 'pf-section-title', isTokyo ? '東京核心：首都、政府與交通樞紐' : '廣島歷史：大久野島、吳市與海事記憶');
    heading.id = coreId;
    core.append(heading);
    const list = element('div', isTokyo ? 'pf-tokyo-core-list' : 'pf-hiroshima-history-list');
    for (const item of items) {
      const entry = element('article', isTokyo ? 'pf-tokyo-core-item' : 'pf-hiroshima-history-item');
      if (!isTokyo && item.name.startsWith('大久野島')) {
        entry.setAttribute('aria-label', '大久野島戰爭遺跡');
        markTravelTarget(entry, travelAnchor('guide', '大久野島戰爭遺跡'));
      }
      entry.append(externalLink(item.name, item.url, isTokyo ? 'pf-tokyo-core-link pf-external' : 'pf-hiroshima-history-link pf-external'));
      const requestedPhotos = [item.photo, ...(item.photos ?? [])].filter((photo): photo is string => Boolean(photo));
      for (const requestedPhoto of requestedPhotos) {
        const corePhoto = allExtraPhotos.find(photo => matchesLocalPhotoUrl(photo.url, requestedPhoto));
        if (!corePhoto) continue;
        const figure = createExtraPhoto(corePhoto);
        figure.classList.add(isTokyo ? 'pf-tokyo-core-photo' : 'pf-hiroshima-history-photo');
        const caption = figure.querySelector('figcaption');
        if (caption) markTravelTarget(caption, travelAnchor('photo', corePhoto.caption));
        figure.querySelector('img')!.addEventListener('error', () => figure.remove(), { once: true });
        entry.append(figure);
      }
      entry.append(element('p', isTokyo ? 'pf-tokyo-core-description' : 'pf-hiroshima-history-description', item.description));
      if (item.related?.length) {
        const sources = element('p', 'pf-hiroshima-history-sources');
        sources.append('相關官方資料：');
        item.related.forEach((related, index) => {
          if (index) sources.append(' · ');
          sources.append(externalLink(related.name, related.url, 'pf-external'));
        });
        entry.append(sources);
      }
      list.append(entry);
    }
    core.append(list);
    page.append(core);
  }

  if (sights.length || guides.length || relatedLinks.length) {
    const sightsSection = element('section', 'pf-sights');
    sightsSection.setAttribute('aria-labelledby', 'pf-sights-title');
    const sightsTitle = element('h2', 'pf-section-title', sights.length ? '景點與旅遊' : '旅遊資訊');
    sightsTitle.id = 'pf-sights-title';
    const sightsHead = element('div', 'pf-section-head');
    sightsHead.append(sightsTitle);
    if (sights.length) sightsHead.append(element('span', 'pf-section-hint',
      sights.some(sight => sight.video || sight.links?.length || sight.mapQuery) ? '景點附影片縮圖、地圖及延伸旅遊連結' : '點景點看官方介紹'));
    sightsSection.append(sightsHead);
    if (guides.length || relatedLinks.length) {
      const tourism = element('div', 'pf-tourism');
      tourism.setAttribute('role', 'group');
      tourism.setAttribute('aria-label', '旅遊資訊');
      if (sights.length) tourism.append(element('h3', 'pf-tourism-title', '旅遊資訊'));
      const links = element('ul', 'pf-tourism-links');
      for (const guide of guides) {
        const row = element('li', 'pf-tourism-item');
        row.append(externalLink(guide.label, guide.url, 'pf-guide pf-external'));
        links.append(row);
      }
      for (const related of relatedLinks) {
        const row = element('li', 'pf-tourism-item');
        row.append(externalLink(related.label, related.url, 'pf-related-link pf-external'));
        if (related.note) row.append(element('p', 'pf-tourism-note', related.note));
        links.append(row);
      }
      tourism.append(links);
      sightsSection.append(tourism);
    }
    const sightsList = element('div', 'pf-sights-list');
    for (const sight of sights) {
      const entry = element('article', 'pf-sight');
      markTravelTarget(entry, travelAnchor('sight', sight.name));
      entry.setAttribute('aria-label', sight.name);
      const name = element('h3','pf-sight-name');
      const official = uniqueExternalLink(sight.name, externalUrl(sight.url)!, 'pf-sight-source pf-external');
      official?.setAttribute('aria-label', `${sight.name}・${sight.sourceName}官方介紹（新分頁）`);
      name.append(official ?? document.createTextNode(sight.name));
      entry.append(name, element('p','pf-sight-description',sight.description));
      const video = createYouTubeVideoCard(sight.video?.videoId, sight.video?.title, sight.name);
      if (video) entry.append(video);
      const sightLinks = element('nav', 'pf-sight-links');
      sightLinks.setAttribute('aria-label', `${sight.name} 延伸旅遊資訊`);
      const usedSightUrls = new Set([externalUrl(sight.url)!]);
      for (const item of sight.links ?? []) {
        const label = text(item?.label);
        const url = externalUrl(item?.url);
        if (!label || !url || usedSightUrls.has(url)) continue;
        usedSightUrls.add(url);
        const link = uniqueExternalLink(label, url, 'pf-sight-extra pf-external');
        if (link) sightLinks.append(link);
      }
      const locationIndex = suppliedSights.indexOf(sight) + 1;
      const location = resolvePlaceLocation(pref.code, `sight:${pref.code}:${locationIndex}`, sight.name);
      const mapQuery = text(sight.mapQuery);
      if (mapQuery && !location) {
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
        const mapLink = uniqueExternalLink('地圖', mapUrl, 'pf-sight-extra pf-sight-map pf-external');
        if (mapLink) sightLinks.append(mapLink);
      }
      const heritage = HERITAGE_DATA.sites.find(site => site.id === text(sight.heritageId)
        && site.places.some(place => heritagePlaceHasPrefecture(place, pref.code)));
      if (heritage) {
        const heritageLink = element('a', 'pf-sight-extra pf-sight-heritage', `「${heritage.zh}」世界遺產條目`);
        heritageLink.href = heritageCountyHref(heritage, pref.code);
        sightLinks.append(heritageLink);
      }
      if (sightLinks.childElementCount) entry.append(sightLinks);
      appendPlaceLocation(entry, location);
      const readings = resolveTermPronunciations(pref.code, sight.name)
        .map(sample => createTermPronunciationLine(sample, sight.name))
        .filter((reading): reading is HTMLElement => reading !== null);
      name.after(...readings);
      sightsList.append(entry);
    }
    if (sights.length) sightsSection.append(sightsList);
    page.append(sightsSection);
  }

  if (extraPhotos.length) {
    const gallery = element('section', 'pf-extra-gallery');
    gallery.setAttribute('aria-labelledby', 'pf-extra-title');
    const title = element('h2', 'pf-section-title', '地方風景');
    title.id = 'pf-extra-title';
    const grid = element('div', 'pf-extra-grid');
    for (const extraPhoto of extraPhotos) {
      // Never repeat an image already serving as the original hero.
      if (extraPhoto.url === imageUrl) continue;
      const figure = createExtraPhoto(extraPhoto);
      const caption = figure.querySelector('figcaption');
      if (caption) markTravelTarget(caption, travelAnchor('photo', extraPhoto.caption));
      figure.querySelector('img')!.addEventListener('error', () => {
        if (figure.classList.contains('pf-sight-shared')) {
          figure.querySelector('img')?.remove();
          return;
        }
        if (figure.closest('.lg-item')) { figure.querySelector('img')?.remove(); return; }
        keepPhotoText(caption, note => gallery.before(note));
        figure.remove();
        if (!grid.childElementCount) gallery.remove();
      }, { once: true });
      grid.append(figure);
    }
    gallery.append(title, grid);
    if (grid.childElementCount) page.append(gallery);
  }

  // Resolve shared photos only after the canonical hero/gallery figures exist.
  if (isCanonicalProfile) {
    const entries = page.querySelectorAll<HTMLElement>('.pf-sight');
    sights.forEach((sight, index) => {
      const heroFigure = hero.querySelector<HTMLElement>('.pf-photo');
      const figure = applySightPhoto(pref.code, sight, allExtraPhotos,
        imageUrl && heroFigure && photo ? { url: photo.url, figure: heroFigure } : undefined, page);
      if (figure) entries[index].append(figure);
    });
  }

  // Mapped cameras belong exclusively to the map page. Only retain safe
  // original-site resources for cameras which cannot be placed on that map.
  if (originalOnly.length) {
    const section = element('section', 'pf-original-section');
    section.setAttribute('aria-labelledby', 'pf-original-title');
    const heading = element('h2', 'pf-section-title', '原站觀看');
    heading.id = 'pf-original-title';
    section.append(heading, element('p', 'pf-list-note', '以下鏡頭未有可用座標，直接在原站觀看。'));
    const list = element('ul', 'pf-original-list');
    for (const camera of originalOnly) {
      const row = element('li', 'pf-original');
      const place = camera.place || camera.name;
      const link = uniqueExternalLink(place, externalUrl(camera.pageUrl)!, 'pf-original-link pf-external');
      if (!link) continue;
      link.setAttribute('aria-label', `${place}・原站觀看（新分頁）`);
      row.append(link);
      if (camera.provider) row.append(element('span', 'pf-provider', camera.provider));
      list.append(row);
    }
    section.append(list);
    if (list.childElementCount) page.append(section);
  }

  const resourceUrl = externalUrl(resource?.url);
  // Keep the original official resource once, never as another map/camera CTA.
  // A repeated guide or original-site destination needs no second visible link.
  if (resource && resourceUrl && text(resource.name) && !linkedUrls.has(resourceUrl)) {
    const door = element('aside', 'pf-resource');
    door.setAttribute('aria-label', '當地官方資源');
    door.append(element('h2', 'pf-subtitle', '當地官方資源'));
    door.append(uniqueExternalLink(resource.name, resourceUrl, 'pf-resource-link pf-external')!);
    if (text(resource.provider)) door.append(element('p', 'pf-resource-provider', resource.provider));
    if (text(resource.note)) door.append(element('p', 'pf-resource-note', resource.note));
    page.append(door);
  }
  // Preserve the original guide/sight links. New citations can point to their
  // existing destinations rather than duplicate the same external source.
  if (isCanonicalProfile) {
    const existingSources = new Map<string, string>();
    let index = 0;
    for (const link of Array.from(page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]'))) {
      // Attribution may be collapsed; prefer the always-visible guide/sights.
      if (link.closest('details') || existingSources.has(link.href)) continue;
      if (!link.id) link.id = `pf-existing-source-${pref.code}-${index++}`;
      existingSources.set(link.href, `#${link.id}`);
    }
    const localGuide = createLocalGuide(pref, existingSources);
    if (localGuide) {
      // The Okunoshima war-ruins article is now merged into the Hiroshima
      // core locality card; keep its source/photo data, but do not render a
      // second copy later in the page.
      if (pref.code === '34') {
        const article = localGuide.querySelector<HTMLElement>('[aria-label="大久野島戰爭遺跡"]');
        const video = article?.querySelector<HTMLAnchorElement>('.pf-sight-video');
        const core = Array.from(page.querySelectorAll<HTMLElement>('.pf-hiroshima-history-item'))
          .find(entry => entry.querySelector('.pf-hiroshima-history-link')?.textContent?.includes('大久野島'));
        if (video && core) core.append(video);
        article?.remove();
      }
      appendMascotStoryShortcuts(shortcuts, localGuide);
      // Shared URLs outlive replaced or withdrawn portraits. Keep this retired
      // Gifu photo fragment on the real athlete article, even for external-only photos.
      if (pref.code === '21') {
        const athlete = findTravelTarget(localGuide, `#${travelAnchor('guide', '高橋尚子：長良川畔的金牌足印')}`);
        if (athlete) athlete.dataset.travelAliases = travelAnchor('photo', '高橋尚子正在參加馬拉松。');
      }
      // Bind exact rendered articles first; the inline binder then moves every
      // bound original (and its deep anchors) into its article, never clones it.
      const bindPhotoArticle = (guideTitle: string, caption: HTMLElement | null, label: string): boolean => {
        const entry = findTravelTarget(localGuide, `#${travelAnchor('guide', guideTitle)}`);
        if (!caption || !entry?.matches('article.lg-item') || entry.getAttribute('aria-label') !== guideTitle) return false;
        if (Array.from(caption.querySelectorAll('a')).some(link => link.getAttribute('href') === `#${entry.id}`)) return true;
        const jump = element('a', 'lg-source', `看實景相片（${label}）`);
        jump.href = `#${caption.id}`;
        const row = element('p', 'lg-item-source');
        row.append(jump);
        entry.append(row);
        const back = element('a', 'pf-credit', `返回文章：${guideTitle}`);
        back.href = `#${entry.id}`;
        caption.append(back);
        return true;
      };
      const heroTitle = getGuideHeroTitle(pref.code, photo);
      const heroBound = Boolean(heroTitle && imageUrl && bindPhotoArticle(heroTitle,
        findTravelTarget(page, '#travel-photo-main'), photo!.alt));
      for (const extraPhoto of allExtraPhotos) {
        const guideTitle = text(extraPhoto.guideTitle);
        if (extraPhoto.code !== pref.code || !guideTitle) continue;
        if (heroBound && extraPhoto.url === imageUrl) continue;
        const caption = findTravelTarget(page, extraPhoto.url === imageUrl
          ? '#travel-photo-main' : `#${travelAnchor('photo', extraPhoto.caption)}`);
        bindPhotoArticle(guideTitle, caption, extraPhoto.caption);
      }
      const locations = localGuide.querySelectorAll<HTMLElement>('[data-destination="true"]');
      const sightsSection = page.querySelector('.pf-sights');
      if (locations.length && sightsSection) {
        const nav = element('nav', 'pf-destination-index');
        nav.setAttribute('aria-label', '更多景點');
        nav.append(element('h3', 'pf-tourism-title', '更多景點 · 點選看本頁介紹'));
        const links = element('ul', 'pf-tourism-links');
        for (const place of Array.from(locations)) {
          const li = element('li', 'pf-tourism-item');
          const link = element('a', 'pf-destination-link', place.getAttribute('aria-label') ?? '');
          link.href = `#${place.id}`;
          li.append(link); links.append(li);
        }
        nav.append(links); sightsSection.append(nav);
      }
      const gallery = page.querySelector('.pf-extra-gallery');
      if (gallery) gallery.after(localGuide);
      else hero.after(localGuide);
    }
  }
  stopPronunciationWithin(root);
  root.replaceChildren(page);
  bindGuideInlinePhotos(page, pref.code, allExtraPhotos);
  if (isCanonicalProfile) applyHistoryArticles(page, pref.code);
  bindTravelTargets(root, page);
}
