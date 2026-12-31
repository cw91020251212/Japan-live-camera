import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { PREFECTURES } from '../src/regions';
import { travelAnchor } from '../src/travel-anchor';
import { prepareEditorialQuotations } from './editorial-quotations-plugin';

const PRONUNCIATION_ID = 'virtual:prefecture-pronunciations';
const LOCATION_PREFIX = 'virtual:place-locations/';
const BUNDLE_PREFIX = 'virtual:prefecture-bundle/';

function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function text(value: unknown): value is string {
  return typeof value === 'string' && Boolean(value.trim());
}
function strictText(value: unknown): value is string {
  return typeof value === 'string' && value === value.trim() && Boolean(value) && !/[\u0000-\u001f\u007f]/.test(value);
}
function httpsUrl(value: unknown): string | null {
  if (!text(value) || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function strictHttps(value: unknown): URL | null {
  if (!strictText(value) || /[\\\s]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && url.href === value ? url : null;
  } catch { return null; }
}
function hasOnlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}
function signature(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(signature).join(',')}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${signature(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function stripKeys(value: unknown, keys: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map(item => stripKeys(item, keys));
  if (!object(value)) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !keys.has(key))
      .map(([key, item]) => [key, stripKeys(item, keys)]),
  );
}
function assertNoPrivateFields(value: unknown, context: string): void {
  if (Array.isArray(value)) { value.forEach(item => assertNoPrivateFields(item, context)); return; }
  if (!object(value)) return;
  for (const [key, item] of Object.entries(value)) {
    if (key === 'evidence' || key === 'checkedOn') {
      throw new Error(`Refused to emit private editorial key "${key}" in ${context}`);
    }
    assertNoPrivateFields(item, context);
  }
}

const LOCATION_ID_PATTERN = /^(?:sight:\d{2}:\d+|guide:\d{2}:\d+|castle:[a-z0-9-]+|mountain:m\d{3}|heritage-site:\d+|heritage-component:\d+:\d+|article:[a-z0-9-]+)$/;
const LOCATION_KINDS = new Set(['address', 'entrance', 'trailhead', 'representative']);

function normalizeLocations(input: unknown): { asOf: string; locations: any[] } {
  const data = input as { asOf?: unknown; locations?: any[] } | null;
  const rows = Array.isArray(data?.locations) ? data.locations : [];
  const counts = new Map<string, number>();
  for (const item of rows) {
    if (item && typeof item.id === 'string') counts.set(item.id, (counts.get(item.id) ?? 0) + 1);
  }
  const locations: any[] = [];
  const seen = new Set<string>();
  for (const item of rows) {
    if (!item || typeof item.id !== 'string' || !LOCATION_ID_PATTERN.test(item.id)) continue;
    const pref = item.id.match(/^(?:sight|guide):(\d{2}):/);
    if (pref && (Number(pref[1]) < 1 || Number(pref[1]) > 47)) continue;
    const mountain = item.id.match(/^mountain:m(\d{3})$/);
    if (mountain && (Number(mountain[1]) < 1 || Number(mountain[1]) > 100)) continue;
    if (seen.has(item.id) || counts.get(item.id) !== 1
      || typeof item.name !== 'string' || !item.name.trim() || !LOCATION_KINDS.has(item.kind)
      || typeof item.label !== 'string' || !item.label.trim()) continue;
    const address = typeof item.address === 'string' && item.address.trim() && !/[\u0000-\u001f\u007f]/.test(item.address) ? item.address.trim() : undefined;
    const mapQuery = typeof item.mapQuery === 'string' && item.mapQuery.trim().length <= 256 && !/[\u0000-\u001f\u007f]/.test(item.mapQuery) ? item.mapQuery.trim() : undefined;
    const latitude = typeof item.latitude === 'number' && Number.isFinite(item.latitude) ? item.latitude : undefined;
    const longitude = typeof item.longitude === 'number' && Number.isFinite(item.longitude) ? item.longitude : undefined;
    const hasLat = latitude !== undefined, hasLon = longitude !== undefined;
    if (hasLat !== hasLon) continue;
    if (hasLat && (latitude < 20 || latitude > 50 || longitude! < 122 || longitude! > 154)) continue;
    if (!address && !hasLat && !mapQuery) continue;
    const sources = (Array.isArray(item.sources) ? item.sources : []).flatMap((source: any) => {
      const url = httpsUrl(source?.url);
      return url && typeof source?.label === 'string' && source.label.trim()
        ? [{ label: source.label.trim(), url }] : [];
    });
    if (!sources.length) continue;
    seen.add(item.id);
    locations.push({
      id: item.id,
      name: item.name.trim(),
      kind: item.kind,
      label: item.label.trim(),
      ...(address ? { address } : {}),
      ...(mapQuery ? { mapQuery } : {}),
      ...(hasLat ? { latitude, longitude } : {}),
      sources,
    });
  }
  return { asOf: typeof data?.asOf === 'string' ? data.asOf : '', locations };
}

const PORTRAIT_NOTES = new Set(['保留全幅；縮小並轉為 WebP，未裁切。', '轉為 WebP，未裁切。']);
const SIGHT_PHOTO_NOTES = new Set(['已按原比例縮小至最長邊 1,600 px，轉為 WebP，未裁切。', '已轉為 WebP；尺寸不變，未裁切。']);
function isAttributionLicense(license: unknown, licenseUrl: unknown): boolean {
  if (typeof license !== 'string' || typeof licenseUrl !== 'string') return false;
  const label = /^CC (BY|BY-SA) (1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)$/.exec(license);
  const deed = /^https:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/(1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)\/(?:([a-z]{2}|igo)\/)?(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.exec(licenseUrl);
  return Boolean(label && deed && label[1].toLowerCase() === deed[1] && label[2] === deed[2]
    && (deed[2] !== '2.1' || deed[3] === 'jp')
    && !(deed[3] && deed[2] === '4.0') && !(deed[3] === 'igo' && deed[2] !== '3.0'));
}

function normalizeExtraPhotosData(input: unknown, portraitGuides: Set<string>): any[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const photos: any[] = [];
  for (const item of input) {
    if (!object(item)) continue;
    if (typeof item.code !== 'string' || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(item.code)) continue;
    if (typeof item.url !== 'string' || !/^\/photos\/(?:extra-[a-zA-Z0-9._-]+|shizuoka-sight-22-[a-z0-9-]+)\.webp$/.test(item.url)) continue;
    if (!['caption', 'alt', 'author'].every(key => text(item[key]))) continue;
    const legacy = item.license === 'CC0 1.0' || item.license === '公有領域';
    if (!legacy && !isAttributionLicense(item.license, item.licenseUrl)) continue;
    if (item.role === 'portrait'
      && (!text(item.guideTitle) || !portraitGuides.has(`${item.code}:${item.guideTitle.trim()}`)
        || typeof item.attributionNote !== 'string' || !PORTRAIT_NOTES.has(item.attributionNote))) continue;
    if (item.role === 'photo' && item.attributionNote !== undefined
      && (typeof item.attributionNote !== 'string' || !SIGHT_PHOTO_NOTES.has(item.attributionNote))) continue;
    if (!legacy && item.role !== 'portrait' && item.role !== 'photo') continue;
    if (typeof item.width !== 'number' || !Number.isSafeInteger(item.width) || item.width <= 0
      || typeof item.height !== 'number' || !Number.isSafeInteger(item.height) || item.height <= 0) continue;
    const sourceUrl = httpsUrl(item.sourceUrl);
    const licenseUrl = httpsUrl(item.licenseUrl);
    const key = `${item.code}:${item.url}`;
    if (!sourceUrl || !licenseUrl || seen.has(key)) continue;
    seen.add(key);
    photos.push({
      code: item.code, url: item.url, caption: (item.caption as string).trim(),
      alt: (item.alt as string).trim(), author: (item.author as string).trim(),
      sourceUrl, license: item.license, licenseUrl, width: item.width, height: item.height,
      ...(text(item.guideTitle) ? { guideTitle: item.guideTitle.trim() } : {}),
      ...(text(item.originalTitle) ? { originalTitle: item.originalTitle.trim() } : {}),
      ...(item.role === 'portrait' ? { role: item.role, attributionNote: item.attributionNote } : {}),
      ...(item.role === 'photo' && typeof item.attributionNote === 'string' ? { role: item.role, attributionNote: item.attributionNote } : {}),
      ...(item.role === 'portrait' && item.media === 'illustration' ? { media: 'illustration' } : {}),
    });
  }
  return photos;
}

const RESTRICTED_CODES: Record<string, string> = {
  '02': 'by-nc-nd', '03': 'by-nc-sa', '10': 'by-nc-nd', '15': 'by-nd', '17': 'by-nd',
  '26': 'by-nd', '27': 'by-nd', '30': 'by-nd', '32': 'by-nd', '36': 'by-nd', '44': 'by-nc',
};

function characterCredit(value: unknown): boolean {
  return text(value) && /^權利人：[^；\n]+；許可範圍：[^；\n]+；署名：[^；\n]+$/.test(value.trim())
    && value.trim().split('；').every(part => Boolean(part.split('：').slice(1).join('：').trim()));
}
function pairedLicense(license: string, url: string, basis: string): boolean {
  if (basis === 'open') {
    return license === 'CC0 1.0' && /^https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.test(url)
      || license === '公有領域' && /^https:\/\/creativecommons\.org\/publicdomain\/mark\/1\.0\/(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.test(url);
  }
  if (basis === 'official') return !/\bCC(?:0|\s|[-/])|creative\s+commons|公有領域|public\s*domain|\bPD\b/i.test(license);
  return isAttributionLicense(license, url);
}

const MASCOT_VARIANTS: Record<string, string> = {
  '鸟':'鳥','贺':'賀','库':'庫','広':'廣','泻':'潟','枥':'栃','冲':'沖','県':'縣','县':'縣','静':'靜','广':'廣','徳':'德','爱':'愛','岛':'島','児':'兒','儿':'兒','縄':'繩','绳':'繩','长':'長','宫':'宮','东':'東','叶':'葉','冈':'岡','马':'馬','泽':'澤','壶':'壺','侍':'侍','猫':'貓','亲':'親','龙':'龍','须':'須','滨':'濱','浜':'濱','崎':'崎','荘':'莊','庄':'莊','桜':'櫻','樱':'櫻','黒':'黑','国':'國','体':'體','塩':'鹽','盐':'鹽','観':'觀','观':'觀','乡':'鄉','彦':'彥','会':'會',
};
function normalizeMascotQuery(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
    .replace(/./gu, c => MASCOT_VARIANTS[c] ?? c).replace(/[\s\u3000・･＆&（）()：:、,\-–—'’]/g, '');
}
const MASCOT_ROMAJI = ['Kyun chan','Ikubee','Wanko kyodai','Musubimaru','Ndacchi','Kitekerokun','Kibitan','Fureachan','Tochimarukun','Gunmachan','Kobaton|Saitamacchi','Chibakun','Yurito','Kanagawa Kintaro','Tokkikki','Kitokito kun','Hyakumansan','Hapiryu|Dino happiness','Takeda Hishimaru','Arukuma','Minamo','Fujippi','Hidecchi','Tokomaru','Water tan|Uotan','Mayumaro','Mozuyan','Habatan','Sentokun','Kiichan','Toripy','Shimanekko','Momocchi|Uracchi','Hiroshima Kiyomori','Choruru','Sudachikun','Shinsetsuna Aoonikun','Mican|Mikyan|蜜柑狗狗','Kuroshiokun','Ecoton','Tsubosamurai|Tsubonyan','Ganbakun|Ranbachan','Kumamon|くまモン|熊本熊|酷MA萌|酷ま萌','Mejiron','Miyazakiken|ひぃくん|むぅちゃん|かぁくん|Hiikun|Muuchan|Kaakun','Greboo|ぐりぶー|さくら','Hanagasa Mahae|Maharo|マハ朗'];
const MASCOT_READINGS: Record<string, string[]> = {'03':['そばっち','とふっち','こくっち','おもっち','うにっち','Sobacchi','Tofucchi','Kokucchi','Omocchi','Unicchi'],'11':['コバトン','さいたまっち'],'15':['とっぴー','きっぴー'],'18':['はぴりゅう','Dinoはぴねす','ダイノはぴねす','さとりゅう','すぽりゅう','はなりゅう','たべりゅう','Satoryu','Sporyu','Hanaryu','Taberyu'],'19':['たけだひしまる'],'25':['うぉーたん','キャッフィー','チャッフィー','Caffy','Chaffy'],'33':['ももっち','うらっち'],'34':['ひろしまきよもり'],'37':['しんせつなあおおにくん'],'41':['壺侍','壺にゃん','つぼさむらい','つぼにゃん'],'42':['がんばくん','らんばちゃん'],'47':['花笠マハエ','マハエ','はながさまはえ','まはろう']};
const PREF_ROMAJI = ['Hokkaido','Aomori','Iwate','Miyagi','Akita','Yamagata','Fukushima','Ibaraki','Tochigi','Gunma','Saitama','Chiba','Tokyo','Kanagawa','Niigata','Toyama','Ishikawa','Fukui','Yamanashi','Nagano','Gifu','Shizuoka','Aichi','Mie','Shiga','Kyoto','Osaka','Hyogo','Nara','Wakayama','Tottori','Shimane','Okayama','Hiroshima','Yamaguchi','Tokushima','Kagawa','Ehime','Kochi','Fukuoka','Saga','Nagasaki','Kumamoto','Oita','Miyazaki','Kagoshima','Okinawa'];
const MASCOT_SCOPES = new Set(['prefecture', 'municipality', 'regional', 'organization']);

function isHttp(value: unknown): value is string { return typeof value === 'string' && /^https?:\/\//i.test(value); }
function reusableMascotPhoto(photo: any): boolean {
  return !!photo && /^\/photos\/mascot-index-[\w.-]+\.(?:jpe?g|png|webp)$/i.test(photo.url)
    && !!photo.alt && !!photo.caption && !!photo.author && isHttp(photo.sourceUrl) && isHttp(photo.licenseUrl)
    && Number.isInteger(photo.width) && photo.width > 0 && Number.isInteger(photo.height) && photo.height > 0
    && !/quotation|editorial|criticism|引用|新聞|news/i.test(photo.license)
    && /CC[ -]?BY(?:[ -]?SA)?\b|CC0|public domain|公共領域|permission|許可|授權/i.test(photo.license);
}

function buildPreparedData(root: string) {
  const readJson = (rel: string) => JSON.parse(readFileSync(resolve(root, rel), 'utf8'));
  const rawGuides = readJson('data/local-guides.json') as Record<string, any>;
  const guides = stripKeys(rawGuides, new Set(['checkedOn'])) as Record<string, any>;
  const census = readJson('data/prefecture-population.json') as { asOf: string; unit: string; sourceUrl: string; values: Record<string, number> };
  const areaData = readJson('data/prefecture-area.json') as { asOf: string; unit: string; sourceName: string; sourceUrl: string; values: Record<string, number>; referenceCodes: string[] };
  const sights = readJson('data/prefecture-sights.json') as Record<string, any[]>;
  const rawExtra = readJson('data/extra-photos.json');
  const rawProfilePhotos = readJson('data/prefecture-profile-photos.json');
  const rawSightPhotos = readJson('data/sight-photos.json');
  const rawArticlePhotos = readJson('data/article-photos.json');
  const rawIntactApprovals = readJson('data/article-intact-photo-approvals.json');
  const rawHistory = readJson('data/history-articles.json') as any[];
  const rawPortraits = readJson('data/person-portraits.json') as Record<string, any>;
  const rawTerms = readJson('data/pronunciation-terms.json') as any[];
  const rawLocations = readJson('data/place-locations.json');
  const rawMascotEmbeds = readJson('data/mascot-static-embeds.json');
  const mascotSourceImages = readJson('data/mascot-source-images.json') as Record<string, string>;
  const rawMascotDirectory = readJson('data/mascot-directory.json') as { asOf: string; items: any[] };
  const quotations = prepareEditorialQuotations(root);

  const localGuidesByCode = new Map<string, any>();
  const portraitGuides = new Set<string>();
  for (const pref of PREFECTURES) {
    const code = pref.code;
    const card = guides[code];
    if (card && card.code === code && Array.isArray(card.items)) {
      for (const item of card.items) {
        if ((item.category === 'people' || item.category === 'athlete') && text(item.title)) {
          portraitGuides.add(`${code}:${item.title.trim()}`);
        }
      }
    }
    if (Object.hasOwn(guides, code) && Object.hasOwn(census.values, code) && Object.hasOwn(areaData.values, code)) {
      const persons = census.values[code];
      const squareKilometers = areaData.values[code];
      const isReferenceValue = areaData.referenceCodes.includes(code);
      if (census.unit === '人' && Number.isSafeInteger(persons) && persons > 0
        && areaData.unit === '平方公里' && /^\d{4}-\d{2}-\d{2}$/.test(areaData.asOf)
        && Number.isFinite(squareKilometers) && squareKilometers > 0
        && Math.abs(Math.round(squareKilometers * 100) - squareKilometers * 100) <= 1e-7
        && areaData.sourceName.trim() && httpsUrl(areaData.sourceUrl)) {
        localGuidesByCode.set(code, {
          ...card,
          population: { persons, asOf: census.asOf, sourceLabel: '日本總務省統計局・國勢調查', url: census.sourceUrl },
          area: { squareKilometers, asOf: areaData.asOf, sourceLabel: areaData.sourceName, url: areaData.sourceUrl, isReferenceValue },
        });
      }
    }
  }

  const extraPhotos = normalizeExtraPhotosData(stripKeys(rawExtra, new Set(['evidence'])), portraitGuides);

  const isScenery = (photo: any): boolean => {
    if (photo.role === 'portrait') return false;
    const guide = localGuidesByCode.get(photo.code);
    return !guide?.items.some((item: any) => ['people', 'athlete'].includes(item.category) && item.title === photo.guideTitle);
  };
  const sightPhotos: any[] = [];
  const seenSightPhoto = new Set<string>();
  for (const value of Array.isArray(rawSightPhotos) ? rawSightPhotos : []) {
    if (!object(value)) continue;
    const code = value.code;
    if (typeof code !== 'string' || !Object.hasOwn(sights, code)
      || !sights[code].some(s => s.name === value.sightName && s.url === value.sightUrl)
      || !text(value.matchTitle)
      || (Object.hasOwn(value, 'evidence') && !text(value.evidence))) continue;
    const key = `${code}:${value.sightUrl}`;
    if (seenSightPhoto.has(key)) continue;
    const identity = { code, sightName: value.sightName, sightUrl: value.sightUrl, matchTitle: value.matchTitle };
    if (typeof value.photoUrl === 'string' && value.photo === undefined) {
      sightPhotos.push({ ...identity, photoUrl: value.photoUrl });
    } else if (value.photoUrl === undefined) {
      const photo = normalizeExtraPhotosData([stripKeys(value.photo, new Set(['evidence']))], portraitGuides)[0];
      if (!photo || photo.code !== code || !isScenery(photo)) continue;
      sightPhotos.push({ ...identity, photo });
    } else continue;
    seenSightPhoto.add(key);
  }

  // Existing original guard for article photos
  const existingOriginals = new Set<string>();
  const existingImages = new Set<string>();
  const indexExisting = (value: unknown): void => {
    if (Array.isArray(value)) { value.forEach(indexExisting); return; }
    if (!object(value)) return;
    for (const key of ['sourceUrl', 'creditUrl']) {
      const src = httpsUrl(value[key]);
      if (src) existingOriginals.add(src);
    }
    if (typeof value.url === 'string' && value.url.startsWith('/photos/')) existingImages.add(value.url);
    Object.values(value).forEach(indexExisting);
  };
  [rawExtra, rawProfilePhotos, rawSightPhotos].forEach(indexExisting);

  const sanitizedIntact = stripKeys(rawIntactApprovals, new Set(['evidence']));
  const approvedIntact = Array.isArray(sanitizedIntact) ? sanitizedIntact : [];
  const intactSignatures = new Set(approvedIntact.filter((item: any) => object(item)
    && approvedIntact.filter((other: any) => object(other) && (other.code === item.code
      || object(other.photo) && object(item.photo) && (other.photo.sourceUrl === item.photo.sourceUrl || other.photo.url === item.photo.url))).length === 1).map(signature));

  const categoryOf = (code: string, kind: string, title: string): string | undefined => {
    if (kind === 'sight') return sights[code]?.filter(item => item.name === title).length === 1 ? 'sight' : undefined;
    if (guides[code]?.code !== code) return undefined;
    const matches = guides[code].items.filter((item: any) => item.title === title);
    return matches.length === 1 ? matches[0].category : undefined;
  };

  const normalizeArticles = (input: unknown): any[] => {
    if (!Array.isArray(input)) return [];
    const sanitized = stripKeys(input, new Set(['evidence'])) as any[];
    const result: any[] = [];
    const targets = new Set<string>(), urls = new Set<string>(), originals = new Set<string>();
    for (const item of sanitized) {
      if (!object(item) || !hasOnlyKeys(item, ['code', 'kind', 'title', 'photo', 'rights', 'context'])
        || !text(item.code) || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(item.code)
        || (item.kind !== 'guide' && item.kind !== 'sight') || !text(item.title)) continue;
      const targetCategory = categoryOf(item.code, item.kind, item.title);
      if (!targetCategory) continue;
      const personStory = targetCategory === 'people' || targetCategory === 'athlete';
      let context: any;
      if (personStory || item.context !== undefined) {
        const venue = item.context;
        const guide = guides[item.code]?.items.find((entry: any) => entry.title === item.title);
        if (!personStory || item.kind !== 'guide' || !object(venue) || !hasOnlyKeys(venue, ['place', 'sourceUrl']) || !text(venue.place)) continue;
        const sourceUrl = httpsUrl(venue.sourceUrl);
        if (!sourceUrl || !guide || ![guide.url, guide.extraSource?.url].some(u => httpsUrl(u) === sourceUrl)) continue;
        context = { place: venue.place.trim(), sourceUrl };
      }
      const p = item.photo, r = item.rights;
      if (!object(p) || !object(r)
        || !hasOnlyKeys(p, ['url', 'caption', 'alt', 'author', 'sourceUrl', 'license', 'licenseUrl', 'attributionNote', 'originalTitle', 'width', 'height', 'media'])
        || !hasOnlyKeys(r, ['basis', 'termsUrl', 'creditLine', 'characterRightsUrl', 'characterCredit', 'grantVerified', 'intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext'])) continue;
      if (!text(p.url) || !new RegExp(`^/photos/article-${item.code}-[a-z0-9]+(?:-[a-z0-9]+)*\\.(?:webp|jpg|png)$(?![\\s\\S])`).test(p.url)
        || !['caption', 'alt', 'author', 'license'].every(k => text(p[k]))
        || !['width', 'height'].every(k => typeof p[k] === 'number' && Number.isSafeInteger(p[k]) && (p[k] as number) > 0)
        || !['open', 'attribution', 'official'].includes(r.basis as string)) continue;
      if (context && (!(p.caption as string).includes(context.place) || !(p.alt as string).includes(context.place) || p.media === 'illustration')) continue;
      if (['attributionNote', 'originalTitle'].some(k => p[k] !== undefined && !text(p[k]))
        || p.media !== undefined && !['photo', 'illustration'].includes(p.media as string)
        || r.creditLine !== undefined && !text(r.creditLine)
        || r.grantVerified !== undefined && typeof r.grantVerified !== 'boolean') continue;
      const sourceUrl = httpsUrl(p.sourceUrl), licenseUrl = httpsUrl(p.licenseUrl), termsUrl = httpsUrl(r.termsUrl);
      const restricted = RESTRICTED_CODES[item.code];
      const intact = Boolean(restricted && item.kind === 'guide' && targetCategory === 'mascot'
        && item.context === undefined && p.media === 'photo' && r.basis === 'attribution' && r.intactPhoto === true
        && r.grantVerified === undefined && r.useContext === 'noncommercial-cultural-travel-education'
        && typeof r.sourceSha256 === 'string' && /^[a-f0-9]{64}$/.test(r.sourceSha256) && !/^0{64}$/.test(r.sourceSha256)
        && p.url === ['', 'photos', `article-${item.code}-intact-${r.sourceSha256}.jpg`].join('/')
        && text(p.originalTitle) && text(p.attributionNote) && text(r.creditLine)
        && httpsUrl(r.sourceImageUrl)?.startsWith('https://live.staticflickr.com/')
        && text(p.license) && p.license.includes(`CC ${restricted.toUpperCase()} 2.0`)
        && typeof p.licenseUrl === 'string' && new RegExp(`^https://creativecommons\\.org/licenses/${restricted}/2\\.0/(?:deed\\.en|legalcode\\.en)?$`).test(p.licenseUrl)
        && r.termsUrl === p.licenseUrl && intactSignatures.has(signature(item)));
      if (['intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext'].some(k => r[k] !== undefined) && !intact) continue;
      if (!sourceUrl || !licenseUrl || !termsUrl || (!intact && !pairedLicense(p.license as string, licenseUrl, r.basis as string))) continue;
      if (p.license !== (p.license as string).trim() || existingOriginals.has(sourceUrl) || existingImages.has(p.url)) continue;
      if (r.basis === 'official' && (r.grantVerified !== true || licenseUrl !== termsUrl || (new URL(termsUrl).pathname === '/' && new URL(termsUrl).hash !== '#terms'))) continue;
      const needsCharacter = targetCategory === 'mascot' || r.characterRightsUrl !== undefined || r.characterCredit !== undefined;
      const characterRightsUrl = httpsUrl(r.characterRightsUrl);
      if (needsCharacter && (!characterRightsUrl || !characterCredit(r.characterCredit))) continue;
      const targetKey = `${item.code}:${item.kind}:${item.title}`;
      if (targets.has(targetKey) || urls.has(p.url) || originals.has(sourceUrl)) continue;
      targets.add(targetKey); urls.add(p.url); originals.add(sourceUrl);
      result.push({
        code: item.code, kind: item.kind, title: item.title,
        ...(context ? { context } : {}),
        photo: {
          url: p.url, caption: (p.caption as string).trim(), alt: (p.alt as string).trim(),
          author: (p.author as string).trim(), sourceUrl, license: p.license, licenseUrl,
          width: p.width, height: p.height,
          ...(p.attributionNote ? { attributionNote: (p.attributionNote as string).trim() } : {}),
          ...(p.originalTitle ? { originalTitle: (p.originalTitle as string).trim() } : {}),
          ...(p.media ? { media: p.media } : {}),
        },
        rights: {
          basis: r.basis, termsUrl,
          ...(r.creditLine ? { creditLine: (r.creditLine as string).trim() } : {}),
          ...(needsCharacter ? { characterRightsUrl: characterRightsUrl!, characterCredit: (r.characterCredit as string).trim() } : {}),
          ...(typeof r.grantVerified === 'boolean' ? { grantVerified: r.grantVerified } : {}),
          ...(intact ? {
            intactPhoto: true, sourceSha256: r.sourceSha256,
            sourceImageUrl: r.sourceImageUrl, useContext: 'noncommercial-cultural-travel-education',
          } : {}),
        },
      });
    }
    return result;
  };

  const articlePhotos = normalizeArticles(rawArticlePhotos);

  const historyArticles = rawHistory.map(record => {
    const clean = stripKeys(record, new Set(['evidence'])) as any;
    if (Array.isArray(clean.photos)) {
      clean.photos = clean.photos.flatMap((photo: any) => {
        const normalized = normalizeArticles([photo.article])[0];
        return normalized ? [{ ...photo, article: normalized }] : [];
      });
    }
    return clean;
  });

  // Approved mascot static embeds
  const commonEmbedKeys = ['code', 'title', 'category', 'subjects', 'mode', 'media', 'imageUrl', 'href', 'sourcePage', 'termsUrl', 'publisher', 'credit', 'alt', 'caption', 'width', 'height', 'publishing'];
  const optionalEmbedKeys = ['characterRightsUrl', 'characterCredit', 'copyright'];
  const modeEmbedKeys: Record<string, string[]> = {
    flickr: ['photoId', 'author', 'authorUrl', 'oembedUrl'],
    banner: ['originalImageUrl', 'mandatoryHref', 'localAsset'],
    'official-cover': ['videoId', 'oembedUrl'],
  };
  const hostMatches = (value: unknown, expected: unknown) => Boolean(strictHttps(value) && strictHttps(value)!.hostname === expected);
  const validOembed = (value: unknown, hostname: string, pathname: string, href: string) => {
    const url = strictHttps(value);
    return Boolean(url && url.hostname === hostname && url.pathname === pathname && !url.hash
      && url.searchParams.get('url') === href && url.searchParams.get('format') === 'json'
      && [...url.searchParams].length === 2);
  };
  const sanitizedEmbeds = stripKeys(rawMascotEmbeds, new Set(['evidence']));
  const reviewedEmbeds = (Array.isArray(sanitizedEmbeds) ? sanitizedEmbeds : []).filter((value: unknown) => {
    if (!object(value) || !['flickr', 'banner', 'official-cover'].includes(value.mode as string)) return false;
    const mode = value.mode as string;
    if (mode === 'official-cover') return false;
    if (!hasOnlyKeys(value, [...commonEmbedKeys, ...optionalEmbedKeys, ...modeEmbedKeys[mode]])
      || commonEmbedKeys.some(k => !(k in value))
      || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(value.code as string) || value.category !== 'mascot'
      || !['title', 'imageUrl', 'href', 'sourcePage', 'termsUrl', 'publisher', 'credit', 'alt', 'caption'].every(k => strictText(value[k]))
      || !['width', 'height'].every(k => Number.isSafeInteger(value[k]) && (value[k] as number) > 0 && (value[k] as number) <= 20000)) return false;
    const guide = localGuidesByCode.get(value.code as string);
    const matches = guide && guide.code === value.code ? guide.items.filter((i: any) => i.title === value.title) : [];
    if (matches.length !== 1 || matches[0].category !== 'mascot') return false;
    const subjects = value.subjects, publishing = value.publishing;
    if (!Array.isArray(subjects) || !subjects.length || !subjects.every(strictText) || new Set(subjects).size !== subjects.length
      || !subjects.some(s => (value.title as string).includes(s))
      || !object(publishing) || !hasOnlyKeys(publishing, ['imageHost', 'hrefHost', 'sourceHost', 'termsHost'])
      || !hostMatches(value.href, publishing.hrefHost) || !hostMatches(value.sourcePage, publishing.sourceHost) || !hostMatches(value.termsUrl, publishing.termsHost)) return false;
    if ((value.characterRightsUrl !== undefined || value.characterCredit !== undefined)
      && (!strictHttps(value.characterRightsUrl) || !strictText(value.characterCredit))) return false;
    if (value.copyright !== undefined && !strictText(value.copyright)) return false;
    const image = strictHttps(value.imageUrl);
    if (image && (image.hostname !== publishing.imageHost || image.search || image.hash || !/\.(?:jpg|jpeg|png|gif|webp)$/i.test(image.pathname))) return false;
    if (mode === 'flickr') {
      return Boolean(image && image.hostname === 'live.staticflickr.com' && ['photo', 'illustration'].includes(value.media as string)
        && strictText(value.photoId) && /^\d+$/.test(value.photoId) && strictText(value.author) && strictHttps(value.authorUrl)
        && new RegExp(`^https://www\\.flickr\\.com/photos/[^/?#]+/${value.photoId}/$`).test(value.href as string)
        && value.sourcePage === value.href && value.authorUrl === (value.href as string).replace(`${value.photoId}/`, '')
        && new RegExp(`^/\\d+/${value.photoId}_[a-f0-9]+(?:_[a-z0-9]+)?\\.(?:jpg|png)$`).test(image.pathname)
        && validOembed(value.oembedUrl, 'www.flickr.com', '/services/oembed/', value.href as string));
    }
    const original = strictHttps(value.originalImageUrl);
    if (!original || original.search || original.hash || !/\.(?:gif|png|jpg|jpeg|webp)$/i.test(original.pathname)
      || value.media !== 'illustration' || value.mandatoryHref !== value.href) return false;
    if (value.localAsset !== undefined) {
      const asset = value.localAsset;
      return Boolean(object(asset) && hasOnlyKeys(asset, ['path', 'sha256', 'unmodified']) && asset.path === value.imageUrl
        && /^\/mascot-banners\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:gif|png|jpg)$/.test(asset.path as string)
        && /^[a-f0-9]{64}$/.test(asset.sha256 as string) && asset.unmodified === true && publishing.imageHost === 'local' && !image);
    }
    return Boolean(image && value.imageUrl === value.originalImageUrl);
  });
  const approvedMascotEmbeds = reviewedEmbeds.filter((item: any) => reviewedEmbeds.filter((other: any) =>
    other.code === item.code && other.title === item.title || other.imageUrl === item.imageUrl || other.sourcePage === item.sourcePage).length === 1);

  const normalizedLocations = normalizeLocations(rawLocations);

  const termsByCode = new Map<string, Record<string, any[]>>();
  for (const term of Array.isArray(rawTerms) ? rawTerms : []) {
    if (!term || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(term.code)
      || !text(term.title) || !/^term-[a-z0-9-]+$(?![\s\S])/.test(term.id)
      || !text(term.ja) || !text(term.kana) || !text(term.source)) continue;
    const byTitle = termsByCode.get(term.code) ?? {};
    const group = byTitle[term.title] ?? [];
    if (!group.some(s => s.id === term.id)) group.push(term);
    byTitle[term.title] = group;
    termsByCode.set(term.code, byTitle);
  }

  // Precompute mascot directory entries
  const indexMascot = (item: any, articleTitle?: string) => {
    const pref = PREFECTURES.find(p => p.code === item.code)!;
    const terms = Array.from(new Set([item.name, item.kana ?? '', ...(item.aliases ?? []), item.locality, pref.ja, pref.zh, PREF_ROMAJI[Number(item.code) - 1]].filter(Boolean).map(normalizeMascotQuery)));
    const nameTerms = Array.from(new Set([item.name, item.kana ?? '', ...(item.aliases ?? [])].filter(Boolean).map(normalizeMascotQuery)));
    return { ...item, ...(articleTitle ? { articleTitle } : {}), nameTerms, terms, searchText: terms.join('|') };
  };
  const originalMascots: any[] = [];
  for (const pref of PREFECTURES) {
    for (const item of guides[pref.code]?.items ?? []) {
      if (item.category !== 'mascot') continue;
      const name = item.title.split(/[：:]/, 1)[0];
      originalMascots.push(indexMascot({
        id: `guide-${pref.code}-${travelAnchor('guide', item.title)}`,
        name,
        aliases: [...(MASCOT_ROMAJI[Number(pref.code) - 1] ?? '').split('|'), ...(MASCOT_READINGS[pref.code] ?? [])],
        code: pref.code,
        locality: pref.zh,
        scope: 'prefecture',
        summary: item.detail,
        sourceUrl: item.url,
        sourceLabel: item.sourceLabel,
      }, item.title));
    }
  }
  const mascotEntries = [...originalMascots];
  const mascotIds = new Set(originalMascots.map(e => e.id));
  for (const item of rawMascotDirectory.items ?? []) {
    if (!item || typeof item.id !== 'string' || !item.id || mascotIds.has(item.id)
      || typeof item.name !== 'string' || !item.name
      || !PREFECTURES.some(p => p.code === item.code) || !MASCOT_SCOPES.has(item.scope)
      || typeof item.locality !== 'string' || !item.locality || !isHttp(item.sourceUrl)) continue;
    mascotIds.add(item.id);
    const named = [item.name, item.kana ?? '', ...(item.aliases ?? [])].filter(Boolean).map(normalizeMascotQuery);
    const existing = originalMascots.find(e => e.code === item.code && item.scope === 'prefecture'
      && [e.name, ...(e.aliases ?? [])].some((a: string) => named.includes(normalizeMascotQuery(a))));
    if (existing) {
      const updated = indexMascot({
        ...existing,
        aliases: Array.from(new Set([...(existing.aliases ?? []), item.name, item.kana ?? '', ...(item.aliases ?? [])])),
        photo: reusableMascotPhoto(item.photo) ? item.photo : existing.photo,
      }, existing.articleTitle);
      mascotEntries[mascotEntries.indexOf(existing)] = updated;
      originalMascots[originalMascots.indexOf(existing)] = updated;
    } else {
      mascotEntries.push(indexMascot({ ...item, photo: reusableMascotPhoto(item.photo) ? item.photo : undefined }));
    }
  }
  mascotEntries.sort((a, b) => a.code.localeCompare(b.code));

  const mascotArticlePhotos = articlePhotos.filter(photo =>
    photo.kind === 'guide' && categoryOf(photo.code, 'guide', photo.title) === 'mascot');

  const bundles = new Map<string, any>();
  for (const pref of PREFECTURES) {
    const code = pref.code;
    const countyHistory = historyArticles.filter(record =>
      record.code === code || (Array.isArray(record.related) && record.related.some((r: any) => r.code === code)));
    const historyKeys = new Set(countyHistory.filter(r => r.code === code).map(r => `article:${r.key}`));
    const countyLocations = {
      asOf: normalizedLocations.asOf,
      locations: normalizedLocations.locations.filter(loc =>
        loc.id.startsWith(`sight:${code}:`) || loc.id.startsWith(`guide:${code}:`) || historyKeys.has(loc.id)),
    };
    const bundle = {
      code,
      localGuide: localGuidesByCode.get(code),
      extraPhotos: extraPhotos.filter(p => p.code === code),
      sights: sights[code] ?? [],
      sightPhotos: sightPhotos.filter(p => p.code === code),
      articlePhotos: articlePhotos.filter(p => p.code === code),
      historyArticles: countyHistory,
      personPortraits: rawPortraits[code],
      termPronunciations: termsByCode.get(code) ?? {},
      placeLocations: countyLocations,
      mascotStaticEmbeds: approvedMascotEmbeds.filter((e: any) => e.code === code),
      mascotSourceImage: mascotSourceImages[code],
      editorialQuotations: quotations.filter((q: any) => q.code === code),
    };
    assertNoPrivateFields(bundle, `prefecture-bundle/${code}`);
    bundles.set(code, bundle);
  }

  const mascotBoot = {
    asOf: rawMascotDirectory.asOf,
    entries: mascotEntries.map((entry: any) => {
      const { terms, searchText: _searchText, ...rest } = entry;
      const nameSet = new Set(entry.nameTerms);
      const extraTerms = (terms as string[]).filter(t => !nameSet.has(t));
      return { ...rest, extraTerms };
    }),
    articlePhotos: mascotArticlePhotos,
    staticEmbeds: approvedMascotEmbeds,
    linkPreviews: (() => {
      const rawPreviews = JSON.parse(readFileSync(resolve(root, 'data/mascot-link-previews.json'), 'utf8')).items as Record<string, { url: string; sourceUrl: string }>;
      const compact: Record<string, string | [string, string]> = {};
      for (const [id, item] of Object.entries(rawPreviews)) {
        if (!item || typeof item.url !== 'string' || typeof item.sourceUrl !== 'string') continue;
        const defaultYuru = id.startsWith('yurugp-') ? `https://www.yurugp.jp/yvs/vote/detail/${id.slice(7)}` : '';
        compact[id] = defaultYuru && item.sourceUrl === defaultYuru ? item.url : [item.url, item.sourceUrl];
      }
      return compact;
    })(),
  };
  assertNoPrivateFields(mascotBoot, 'mascot-boot');

  return { bundles, mascotBoot, normalizedLocations };
}

const COMPACT_MASCOT_SCOPES = ['prefecture', 'municipality', 'regional', 'organization'] as const;
const COMPACT_MASCOT_LABELS = ['ゆるキャラグランプリ公式サイト', '日本ご当地キャラクター協会'] as const;
const YURUGP_SOURCE_PREFIX = 'https://www.yurugp.jp/yvs/vote/detail/';
const YURUGP_BLOB_PREFIX = 'https://www.yurugp.jp/rails/active_storage/blobs/proxy/';
const ASSOC_UPLOAD_PREFIX = 'https://gotouchi-chara.jp/wp_jlca/wp-content/uploads/';
const CAMERA_LAND_COMPACT_ID = '\0virtual:camera-land-compact.js';

export function encodeCameraLandModule(rawJson: string): string {
  const land = JSON.parse(rawJson) as {
    type: string;
    features: Array<{
      type: string;
      properties: { code: string; anchor: [number, number]; clearM: number; color: number; [k: string]: unknown };
      geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
    }>;
  };
  if (land.type !== 'FeatureCollection' || !Array.isArray(land.features)) {
    throw new Error('Unexpected camera-land.json structure');
  }
  const encodeRing = (ring: number[][]): number[] => {
    const out: number[] = [];
    let px = 0;
    let py = 0;
    for (const pair of ring) {
      const lon = pair[0];
      const lat = pair[1];
      const x = Math.round(lon * 1e6);
      const y = Math.round(lat * 1e6);
      if (x / 1e6 !== lon || y / 1e6 !== lat) {
        throw new Error(`camera-land.json coordinate exceeds 1e6 lossless precision: [${lon}, ${lat}]`);
      }
      out.push(x - px, y - py);
      px = x;
      py = y;
    }
    return out;
  };
  const encoded = land.features.map(feature => {
    const p = feature.properties;
    const g = feature.geometry;
    const coords = g.type === 'Polygon'
      ? (g.coordinates as number[][][]).map(encodeRing)
      : (g.coordinates as number[][][][]).map(poly => poly.map(encodeRing));
    const propKeys = Object.keys(p);
    const hasOnlyStandardProps = propKeys.length === 4
      && propKeys.includes('code') && propKeys.includes('anchor')
      && propKeys.includes('clearM') && propKeys.includes('color');
    const row: unknown[] = [p.code, p.anchor[0], p.anchor[1], p.clearM, p.color, g.type === 'Polygon' ? 0 : 1, coords];
    if (!hasOnlyStandardProps) row.push(p);
    return row;
  });
  return `
const rows = ${JSON.stringify(encoded)};
function decodeRing(arr) {
  const ring = new Array(arr.length / 2);
  let x = 0, y = 0;
  for (let i = 0, j = 0; i < arr.length; i += 2, j++) {
    x += arr[i]; y += arr[i + 1];
    ring[j] = [x / 1e6, y / 1e6];
  }
  return ring;
}
export default {
  type: 'FeatureCollection',
  features: rows.map(r => ({
    type: 'Feature',
    properties: r[7] ?? { code: r[0], anchor: [r[1], r[2]], clearM: r[3], color: r[4] },
    geometry: {
      type: r[5] === 0 ? 'Polygon' : 'MultiPolygon',
      coordinates: r[5] === 0 ? r[6].map(decodeRing) : r[6].map(poly => poly.map(decodeRing)),
    },
  })),
};
`;
}

function encodeMascotBootModule(
  mascotBoot: {
    asOf: string;
    entries: any[];
    articlePhotos: any[];
    staticEmbeds: any[];
    linkPreviews: Record<string, string | [string, string]>;
    rawPreviews: Record<string, { url: string; sourceUrl: string }>;
  },
  renderModule: string,
  anchorModule: string,
): string {
  const prefBaseTerms: Record<string, string[]> = {};
  for (const pref of PREFECTURES) {
    prefBaseTerms[pref.code] = Array.from(new Set(
      [pref.ja, pref.zh, PREF_ROMAJI[Number(pref.code) - 1]].filter(Boolean).map(normalizeMascotQuery),
    ));
  }
  const coreKeys = new Set([
    'id', 'name', 'code', 'locality', 'scope', 'summary',
    'sourceUrl', 'sourceLabel', 'sourceId', 'nameTerms', 'extraTerms',
  ]);
  const compactRows = mascotBoot.entries.map((entry: any) => {
    const isDefaultYuru = typeof entry.sourceId === 'string'
      && entry.id === `yurugp-${entry.sourceId}`
      && entry.sourceUrl === `${YURUGP_SOURCE_PREFIX}${entry.sourceId}`;
    const scopeIdx = COMPACT_MASCOT_SCOPES.indexOf(entry.scope);
    const labelIdx = entry.sourceLabel !== undefined
      ? (COMPACT_MASCOT_LABELS as readonly string[]).indexOf(entry.sourceLabel)
      : -2;
    const nameSet = new Set<string>(entry.nameTerms);
    const expectedExtra = Array.from(new Set([
      normalizeMascotQuery(entry.locality),
      ...(prefBaseTerms[entry.code] ?? []),
    ])).filter(t => t && !nameSet.has(t));
    const sameExtra = expectedExtra.length === entry.extraTerms.length
      && expectedExtra.every((t, i) => t === entry.extraTerms[i]);
    const isSimpleName = entry.nameTerms.length === 1
      && entry.nameTerms[0] === normalizeMascotQuery(entry.name);
    const rest: Record<string, unknown> = {};
    let hasRest = false;
    for (const [k, v] of Object.entries(entry)) {
      if (!coreKeys.has(k) && v !== undefined) {
        rest[k] = v;
        hasRest = true;
      }
    }
    const row: unknown[] = [
      isDefaultYuru ? 0 : entry.id,
      entry.name,
      entry.code,
      entry.locality,
      scopeIdx >= 0 ? scopeIdx : entry.scope,
      isDefaultYuru ? 0 : entry.sourceUrl,
      labelIdx === -2 ? null : labelIdx >= 0 ? labelIdx : entry.sourceLabel,
      isSimpleName ? 0 : entry.nameTerms,
      sameExtra ? 0 : entry.extraTerms,
      entry.summary ?? null,
      entry.sourceId ?? null,
    ];
    if (hasRest) row.push(rest);
    else if (entry.sourceId === undefined) {
      row.pop();
      if (entry.summary === undefined) row.pop();
    }
    return row;
  });

  const yurugpPreviews: Record<string, string> = {};
  const assocPreviews: Record<string, [string, string]> = {};
  const otherPreviews: Record<string, string | [string, string]> = {};
  for (const [id, item] of Object.entries(mascotBoot.rawPreviews)) {
    if (!item || typeof item.url !== 'string' || typeof item.sourceUrl !== 'string') continue;
    if (id.startsWith('yurugp-') && item.url.startsWith(YURUGP_BLOB_PREFIX) && item.sourceUrl === `${YURUGP_SOURCE_PREFIX}${id.slice(7)}`) {
      yurugpPreviews[id.slice(7)] = item.url.slice(YURUGP_BLOB_PREFIX.length);
    } else if (id.startsWith('association-') && item.url.startsWith(ASSOC_UPLOAD_PREFIX)) {
      assocPreviews[id.slice(12)] = [item.url.slice(ASSOC_UPLOAD_PREFIX.length), item.sourceUrl];
    } else {
      otherPreviews[id] = [item.url, item.sourceUrl];
    }
  }

  return `
    import { renderMascotStaticEmbed } from ${JSON.stringify(renderModule)};
    import { travelAnchor } from ${JSON.stringify(anchorModule)};
    const SCOPES = ${JSON.stringify(COMPACT_MASCOT_SCOPES)};
    const LABELS = ${JSON.stringify(COMPACT_MASCOT_LABELS)};
    const YURUGP_SRC = ${JSON.stringify(YURUGP_SOURCE_PREFIX)};
    const YURUGP_BLOB = ${JSON.stringify(YURUGP_BLOB_PREFIX)};
    const ASSOC_UP = ${JSON.stringify(ASSOC_UPLOAD_PREFIX)};
    const VARIANTS = ${JSON.stringify(MASCOT_VARIANTS)};
    const PREF_BASE = ${JSON.stringify(prefBaseTerms)};
    const norm = v => v.normalize('NFKC').toLowerCase().replace(/[\\u30a1-\\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').normalize('NFC').replace(/./gu, c => VARIANTS[c] ?? c).replace(/[\\s\\u3000・･＆&（）()：:、,\\-–—'’]/g, '');
    const compactRows = ${JSON.stringify(compactRows)};
    const data = { asOf: ${JSON.stringify(mascotBoot.asOf)}, items: [] };
    const articlePhotos = ${JSON.stringify(mascotBoot.articlePhotos)};
    const staticEmbeds = ${JSON.stringify(mascotBoot.staticEmbeds)};
    const yurugpPreviews = ${JSON.stringify(yurugpPreviews)};
    const assocPreviews = ${JSON.stringify(assocPreviews)};
    const otherPreviews = ${JSON.stringify(otherPreviews)};
    let cachedBoot;
    let previewMap;
    export function loadMascotDirectoryBoot() {
      if (!cachedBoot) {
        const entries = compactRows.map(r => {
          const code = r[2];
          const locality = r[3];
          const sourceId = r[10] ?? undefined;
          const id = r[0] === 0 ? 'yurugp-' + sourceId : r[0];
          const sourceUrl = r[5] === 0 ? YURUGP_SRC + sourceId : r[5];
          const sourceLabel = r[6] === null || r[6] === undefined ? undefined : typeof r[6] === 'number' ? LABELS[r[6]] : r[6];
          const nameTerms = r[7] === 0 ? [norm(r[1])] : r[7];
          let extraTerms;
          if (r[8] === 0) {
            const nameSet = new Set(nameTerms);
            const loc = norm(locality);
            const base = PREF_BASE[code] || [];
            const seen = new Set();
            extraTerms = [];
            if (loc && !nameSet.has(loc)) { seen.add(loc); extraTerms.push(loc); }
            for (const t of base) {
              if (t && !nameSet.has(t) && !seen.has(t)) { seen.add(t); extraTerms.push(t); }
            }
          } else {
            extraTerms = r[8];
          }
          const terms = [...nameTerms, ...extraTerms];
          const item = { id, name: r[1], code, locality, scope: typeof r[4] === 'number' ? SCOPES[r[4]] : r[4], sourceUrl };
          if (r[9] !== null && r[9] !== undefined) item.summary = r[9];
          if (sourceLabel !== undefined) item.sourceLabel = sourceLabel;
          if (sourceId !== undefined) item.sourceId = sourceId;
          if (r[11]) Object.assign(item, r[11]);
          item.nameTerms = nameTerms;
          item.terms = terms;
          item.searchText = terms.join('|');
          return item;
        });
        cachedBoot = { data, entries };
      }
      return cachedBoot;
    }
    export function getMascotLinkPreviews() {
      if (!previewMap) {
        previewMap = Object.create(null);
        for (const [suffix, blob] of Object.entries(yurugpPreviews)) {
          previewMap['yurugp-' + suffix] = { url: YURUGP_BLOB + blob, sourceUrl: YURUGP_SRC + suffix };
        }
        for (const [suffix, pair] of Object.entries(assocPreviews)) {
          previewMap['association-' + suffix] = { url: ASSOC_UP + pair[0], sourceUrl: pair[1] };
        }
        for (const [id, value] of Object.entries(otherPreviews)) {
          previewMap[id] = { url: value[0], sourceUrl: value[1] };
        }
      }
      return previewMap;
    }
    export function findMascotGuideArticlePhoto(code, title) {
      return articlePhotos.find(item => item.code === code && item.title === title);
    }
    export function appendMascotPreviewStaticEmbed(holder, code, title) {
      if (holder.tagName !== 'ARTICLE' || holder.id !== travelAnchor('guide', title)
        || holder.getAttribute('aria-label') !== title || !holder.querySelector('.lg-item-text')
        || holder.querySelector('.pf-article-photo, .lg-mascot-static-embed')) return false;
      const item = staticEmbeds.find(value => value.code === code && value.title === title);
      return item ? renderMascotStaticEmbed(holder, item) : false;
    }
  `;
}

export function dataSplitPlugin(): Plugin {
  let root = process.cwd();
  let isBuild = false;
  let cached: ReturnType<typeof buildPreparedData> | null = null;
  let cachedLocations: { asOf: string; locations: any[] } | null = null;

  const getLocations = () => {
    if (!cachedLocations) {
      cachedLocations = normalizeLocations(JSON.parse(readFileSync(resolve(root, 'data/place-locations.json'), 'utf8')));
    }
    return cachedLocations;
  };
  const getPrepared = () => (cached ??= buildPreparedData(root));

  return {
    name: 'atlas-data-split',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
      isBuild = config.command === 'build';
      cached = null;
      cachedLocations = null;
    },
    resolveId(id, importer) {
      if (id === PRONUNCIATION_ID) return `\0${PRONUNCIATION_ID}`;
      if (id.startsWith(LOCATION_PREFIX)) {
        const domain = id.slice(LOCATION_PREFIX.length);
        if (domain === 'mountain' || domain === 'castle' || domain === 'heritage') return `\0${id}`;
      }
      if (id.startsWith(BUNDLE_PREFIX)) {
        const code = id.slice(BUNDLE_PREFIX.length);
        if (/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(code)) return `\0${id}`;
      }
      if (isBuild && importer) {
        const normalizedImporter = importer.replaceAll('\\', '/');
        if (id === './prefecture-slot-fallback' && normalizedImporter.endsWith('/src/prefecture-slot.ts')) {
          return '\0virtual:prefecture-slot-fallback-stub';
        }
        if (id === './mascot-boot-source' && (normalizedImporter.endsWith('/src/mascot-directory.ts') || normalizedImporter.endsWith('/src/mascot-previews.ts'))) {
          return '\0virtual:mascot-boot-compiled';
        }
        if (id === './home-hydrate' && normalizedImporter.endsWith('/src/home.ts')) {
          return '\0virtual:home-hydrate-stub';
        }
        if (id === './camera-land.json' && (normalizedImporter.endsWith('/src/camera-basemap.ts') || normalizedImporter.endsWith('/src/shared-basemap-control.ts'))) {
          return CAMERA_LAND_COMPACT_ID;
        }
      }
      return undefined;
    },
    load(id) {
      if (id === CAMERA_LAND_COMPACT_ID) {
        const file = resolve(root, 'src/camera-land.json');
        this.addWatchFile(file);
        return encodeCameraLandModule(readFileSync(file, 'utf8'));
      }
      if (id === `\0${PRONUNCIATION_ID}`) {
        const file = resolve(root, 'data/pronunciation-sources.json');
        this.addWatchFile(file);
        const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { ja: string; kana: string }>;
        const prefOnly: Record<string, { ja: string; kana: string }> = {};
        for (const [key, value] of Object.entries(raw)) {
          if (/^pref-(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(key) && value && typeof value.ja === 'string' && typeof value.kana === 'string') {
            prefOnly[key] = { ja: value.ja, kana: value.kana };
          }
        }
        return `export default ${JSON.stringify(prefOnly)};`;
      }
      if (id.startsWith(`\0${LOCATION_PREFIX}`)) {
        const domain = id.slice(`\0${LOCATION_PREFIX}`.length);
        const file = resolve(root, 'data/place-locations.json');
        this.addWatchFile(file);
        const all = getLocations();
        const filtered = all.locations.filter(item => {
          if (domain === 'mountain') return item.id.startsWith('mountain:');
          if (domain === 'castle') return item.id.startsWith('castle:');
          return item.id.startsWith('heritage-site:') || item.id.startsWith('heritage-component:');
        });
        return `export default ${JSON.stringify({ asOf: all.asOf, locations: filtered })};`;
      }
      if (id === '\0virtual:prefecture-slot-fallback-stub') {
        return `
          const noop = () => undefined;
          const empty = () => [];
          const nope = () => false;
          export const getLocalGuide = noop;
          export const getExtraPhotos = empty;
          export const getPrefectureSights = empty;
          export const getTermPronunciations = empty;
          export const getPlaceLocation = () => null;
          export const getPersonPortraits = noop;
          export const getMascotSourceImage = noop;
          export const appendGuideArticlePhoto = noop;
          export const bindSightArticlePhotos = noop;
          export const appendMascotStaticEmbed = nope;
          export const appendEditorialQuotation = nope;
          export const createSightPhoto = noop;
          export const bindHistoryArticles = noop;
        `;
      }
      if (id === '\0virtual:home-hydrate-stub') {
        return 'export function hydrateHome() {}';
      }
      if (id === '\0virtual:mascot-boot-compiled') {
        const { mascotBoot } = getPrepared();
        const rawPreviews = JSON.parse(readFileSync(resolve(root, 'data/mascot-link-previews.json'), 'utf8')).items as Record<string, { url: string; sourceUrl: string }>;
        const renderModule = resolve(root, 'src/mascot-static-embed-render.ts').replaceAll('\\', '/');
        const anchorModule = resolve(root, 'src/travel-anchor.ts').replaceAll('\\', '/');
        return encodeMascotBootModule({ ...mascotBoot, rawPreviews }, renderModule, anchorModule);
      }
      if (id.startsWith(`\0${BUNDLE_PREFIX}`)) {
        const code = id.slice(`\0${BUNDLE_PREFIX}`.length);
        const { bundles } = getPrepared();
        const bundle = bundles.get(code);
        if (!bundle) throw new Error(`Unknown prefecture bundle: ${code}`);
        return `export default ${JSON.stringify(bundle)};`;
      }
      return undefined;
    },
  };
}
