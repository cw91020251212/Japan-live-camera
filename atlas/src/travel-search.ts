import { categoryName } from './local-guide-categories';
import { PREFECTURES } from './regions';
import { getPrefectureProfile } from './prefecture-profiles';
import { getPrefectureSights } from './prefecture-sights';
import { getLocalGuide } from './local-guide-data';
import { getTermPronunciations } from './pronunciation-terms';
import { travelAnchor } from './travel-anchor';
import { getExtraPhotos } from './extra-photos';

export interface TravelHit {
  code: string;
  prefecture: string;
  title: string;
  snippet: string;
  /** Fragment identifier, without a leading #. */
  anchor: string;
  match: 'title' | 'body';
}

type SearchText = { source: string; normalized: string; offsets: number[] };
type Section = { title: string; normalizedTitle: string; anchor: string; bodies: SearchText[] };
type Locality = { code: string; prefecture: string; aliases: string[]; names: string; sections: Section[] };

// Orthographic equivalents, not translations or invented tourism keywords.
// Fold both Chinese forms and common Japanese shinjitai to the first character.
const VARIANT_GROUPS = `
縣県县 廣広广 靜静 德徳 愛爱 島岛 兒児儿 繩縄绳 沖冲 長长 宮宫 東东 葉叶 岡冈 馬马 澤沢泽
鳥鸟 賀贺 庫库 潟泻 栃枥 爺爷 國国 龍竜龙 瀨瀬濑 溫温 樂楽乐 會会 鐵鉄铁 體体
臺台 讀読读 達达 稜棱 釀醸酿 齋斎斋 櫻桜樱 驛駅驿 園园 運运 河 館馆 觀観观
與与 為为 開开 闊阔 歷歴历 區区 風风 景 蘋苹 隨随 節节 變変变 換换 燈灯 籠笼
車车 慶庆 側侧 陸陆 奧奥 脈脉 遺遗 產产 跡迹 橫横 鶴鹤 樹树 連连 農农 內内
濱浜滨 學学 科 溪渓 橋桥 頭头 關関关 參参 貝贝 麥麦 麵麺面 湯汤 藝芸艺 萬万
歲歳岁 機机 場场 線线 航 廈厦 列 樓楼 總総总 門门 傳伝传 統统 舞 諸诸 認认
識识 醬酱 專専专 鍋锅 蔬 醃腌 差 當当 倉仓 黃黄 氣気气 訪访 術术 欣 賞赏
護护 爾尔 幅 佈布 藍蓝 凍冻 淺浅 壯壮 層层 塔 眺 峽峡 灣湾 鄉郷乡 飲饮 食
廳庁厅 動动 製制 塗涂 繪絵绘 優优 絲丝 絹绢 織织 窯窑 燒焼烧 燦灿 瓷
幣币 眾众 將将 舉挙举 響响 樣样 滿满 寶宝 實実实 離离 遠远 邊辺边 環环
廣広广 佛仏 話话 語语 後后 時时 來来 過过 進进 預预 計计 修 見见 發発发
復复 建 現现 約约 醫医 遊游 絡络 錄録录 階阶 須须 聯联 隊队 號号 幫帮
讓让 從従从 騎骑 鈿钿 結结 杯 據据 鄰邻 點点 隱隠隐 豐豊丰 御 倫伦 值值
錦锦 鯉鲤 鯛鲷 魚鱼 鮮鲜 鰻鳗 蕎荞 稻稲 糰团 團団团 餅饼 飯饭 餐
榮栄荣 應応应 壓压 雲云 霧雾 兩两 數数 幾几 盡尽 舊旧 碼码 纜缆 髮髪
賣売卖 買买 縮缩 綠緑绿 紅红 蓋盖 終终 熱热 情 帶带 怪 恆恒 無无
寶宝 囲圍围 夢梦 雜雑杂 眞真 裏里 畫画 晝昼 隻只 蠟蜡 導导 轉転转
實実实 藏蔵 滿満满 廢廃废 淨浄净 聽听 處処处 壽寿 懷怀 裝装 極极 員员 戶戸户 澀渋涩 賽赛
`;
const variants = new Map<string, string>();
for (const group of VARIANT_GROUPS.trim().split(/\s+/u)) {
  const existing = new Set(Array.from(group, character => variants.get(character)).filter((value): value is string => Boolean(value)));
  const canonical = existing.values().next().value ?? group[0];
  // A simplified character can merge multiple traditional forms (e.g. 團/糰).
  for (const [character, value] of variants) if (existing.has(value)) variants.set(character, canonical);
  for (const character of group) variants.set(character, canonical);
}

function fold(character: string): string {
  const code = character.codePointAt(0)!;
  // Katakana/hiragana spelling and full-width Latin are searchable alike.
  if (code >= 0x30a1 && code <= 0x30f6) return String.fromCodePoint(code - 0x60);
  return variants.get(character) ?? character.toLowerCase();
}
const STRIP_RE = /[\s\p{P}\p{S}]/gu;
const charCache = new Map<string, string>();
function normalize(value: string): string {
  return Array.from(value.normalize('NFKC'), fold).join('').replace(STRIP_RE, '');
}
function normalizeChar(character: string): string {
  let cached = charCache.get(character);
  if (cached === undefined) {
    cached = normalize(character);
    charCache.set(character, cached);
  }
  return cached;
}
function searchable(source: string): SearchText {
  const offsets: number[] = [];
  const parts: string[] = [];
  let offset = 0;
  for (const character of source) {
    const part = normalizeChar(character);
    if (part) {
      parts.push(part);
      for (let index = 0; index < part.length; index++) offsets.push(offset);
    }
    offset += character.length;
  }
  return { source, normalized: parts.join(''), offsets };
}
const clean = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
function safeUrl(value: unknown, httpsOnly = false): boolean {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/u.test(value)) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || (!httpsOnly && url.protocol === 'http:')) && !url.username && !url.password;
  } catch { return false; }
}

function pronunciationBodies(code: string, title: string): string[] {
  return getTermPronunciations(code, title).flatMap(sample => {
    if (!/^term-[a-z0-9-]+$(?![\s\S])/u.test(sample.id) || !clean(sample.ja) || !clean(sample.kana)) return [];
    // Mirror the visible reading line, without repeating the article's title.
    const japanese = sample.ja === title || sample.ja === sample.kana
      ? sample.kana : `${sample.ja}・${sample.kana}`;
    return [japanese, clean(sample.zhGloss)];
  });
}

let index: Locality[] | undefined;
function materialize(): Locality[] {
  if (index) return index;
  index = PREFECTURES.map(pref => {
    const profile = getPrefectureProfile(pref.code);
    const guide = getLocalGuide(pref.code);
    const names = [pref.zh, pref.ja, clean(guide?.reading)].filter(Boolean);
    const aliases = [...new Set(names.flatMap(name => [normalize(name), normalize(name.replace(/[縣県府都]$/u, ''))]))];
    const sections: Section[] = [];
    const add = (title: string, anchor: string, bodies: string[], renderedTitle = title) => sections.push({
      title, normalizedTitle: normalize(renderedTitle), anchor,
      bodies: bodies.map(clean).filter(Boolean).map(searchable),
    });
    if (safeUrl(profile.sourceUrl) && clean(profile.intro)) add(`${pref.zh}・地方介紹`, 'travel-intro', [profile.intro], '');
    const photo = profile.photo;
    const photoUrl = photo && clean(photo.url);
    const validPhotoUrl = photoUrl && ((/^\/(?!\/)/u.test(photoUrl) && !/[\\\u0000-\u001f\u007f]/u.test(photoUrl)
      && !photoUrl.split('/').includes('..')) || safeUrl(photoUrl, true));
    if (photo && validPhotoUrl && clean(photo.alt) && clean(photo.credit) && safeUrl(photo.creditUrl)) {
      add(photo.alt, 'travel-photo-main', [photo.alt]);
    }
    for (const extra of getExtraPhotos(pref.code)) {
      if (extra.url !== photo?.url) add(extra.caption, travelAnchor('photo', extra.caption), [extra.caption]);
    }
    const sights = getPrefectureSights(pref.code).filter(sight => sight && safeUrl(sight.url)
      && clean(sight.name) && clean(sight.description) && clean(sight.sourceName)).slice(0, 12);
    for (const sight of sights) add(sight.name.trim(), travelAnchor('sight', sight.name),
      [sight.description, ...pronunciationBodies(pref.code, sight.name)]);
    if (guide?.code === pref.code) {
      const seen = new Set<string>();
      for (const area of guide.areas ?? []) {
        if (/^[a-z]+$/.test(area.id) && clean(area.title) && clean(area.text) && clean(area.sourceLabel) && safeUrl(area.url, true)) {
          add(area.title, `travel-area-${area.id}`, [area.text]);
        }
      }
      for (const item of guide.items ?? []) {
        if (!item || !clean(item.category) || !clean(item.title) || !clean(item.text)
          || !clean(item.sourceLabel) || !safeUrl(item.url, true)) continue;
        const key = `${clean(item.title)}\n${clean(item.text)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const readings = pronunciationBodies(pref.code, clean(item.title));
        add(clean(item.title), travelAnchor('guide', item.title), [item.text, ...readings, ...(clean(item.detail) ? [`${categoryName(item.category)} · ${item.detail}`] : [])]);
      }
      if (clean(guide.capital)) add(`${pref.zh}・行政中心`, 'travel-capital', [guide.capital], '行政中心');
      if (clean(guide.reading)) add(`${pref.zh}・日文讀音`, 'travel-reading', [`${pref.ja}・${guide.reading.trim()}`], '日文讀音');
      if (guide.access && clean(guide.access.text) && clean(guide.access.sourceLabel) && safeUrl(guide.access.url, true)) {
        add(`${pref.zh}・如何抵達`, 'travel-access', [guide.access.text], '如何抵達');
      }
    }
    return { code: pref.code, prefecture: pref.zh, aliases, names: names.join('・'), sections };
  });
  return index;
}

/** Return a source excerpt around the actual match, never normalized/invented prose. */
function excerpt(bodies: SearchText[], terms: string[]): string {
  const body = bodies.find(body => terms.some(term => body.normalized.includes(term))) ?? bodies[0];
  if (!body) return '';
  const positions = terms.map(term => body.normalized.indexOf(term)).filter(position => position >= 0);
  const position = positions.length ? body.offsets[Math.min(...positions)] ?? 0 : 0;
  // Use the matching sentence when possible; especially avoid an unrelated intro prefix.
  const before = body.source.slice(0, position);
  const sentenceStart = Math.max(before.lastIndexOf('。'), before.lastIndexOf('！'), before.lastIndexOf('？')) + 1;
  const endMatch = /[。！？]/u.exec(body.source.slice(position));
  const sentenceEnd = endMatch ? position + endMatch.index + 1 : body.source.length;
  if (sentenceEnd - sentenceStart <= 150) return body.source.slice(sentenceStart, sentenceEnd).trim();
  const start = Math.max(sentenceStart, position - 36);
  const end = Math.min(sentenceEnd, position + 110);
  return `${start > sentenceStart ? '…' : ''}${body.source.slice(start, end).trim()}${end < sentenceEnd ? '…' : ''}`;
}

/** Pure, synchronous search of on-page travel prose; no DOM, network or camera data. */
export function searchTravel(query: string): TravelHit[] {
  const terms = [...new Set(query.normalize('NFKC').split(/[\s\p{P}\p{S}]+/u).map(normalize).filter(Boolean))];
  if (!terms.length) return [];
  const localities = materialize();
  const isName = (locality: Locality, term: string) => locality.aliases.includes(term);
  // A name by itself is both a directory lookup and a literal full-text query.
  // Only use it as a geographic filter if there are other search terms.
  const singleName = terms.length === 1 && localities.some(locality => isName(locality, terms[0]));
  const context = singleName ? [] : terms.filter(term => localities.some(locality => isName(locality, term)));
  const subjects = terms.filter(term => !context.includes(term));
  const ranked: { hit: TravelHit; rank: number; order: number }[] = [];
  let order = 0;
  for (const locality of localities) {
    if (!context.every(term => isName(locality, term))) continue;
    if (!subjects.length || (singleName && isName(locality, terms[0]))) {
      ranked.push({ hit: { code: locality.code, prefecture: locality.prefecture, title: locality.prefecture,
        snippet: locality.names, anchor: 'pf-title', match: 'title' },
      rank: -1, order: order++ });
      if (!subjects.length) continue;
    }
    for (const section of locality.sections) {
      const inTitle = (term: string) => section.normalizedTitle.includes(term);
      if (!subjects.every(term => inTitle(term) || section.bodies.some(body => body.normalized.includes(term)))) continue;
      const titleMatch = subjects.every(inTitle);
      const bodyTerms = titleMatch ? subjects : subjects.filter(term => !inTitle(term));
      ranked.push({ hit: { code: locality.code, prefecture: locality.prefecture, title: section.title,
        snippet: excerpt(section.bodies, bodyTerms), anchor: section.anchor, match: titleMatch ? 'title' : 'body' },
      rank: titleMatch ? (section.normalizedTitle === subjects.join('') ? 0 : 1) : 2, order: order++ });
    }
  }
  return ranked.sort((a, b) => a.rank - b.rank || a.order - b.order).map(({ hit }) => hit);
}
