import manifestJson from '../data/mascot-static-embeds.json?raw';
import { getLocalGuide } from './local-guide-data';
import { travelAnchor } from './travel-anchor';
import './mascot-static-embeds.css';

export type MascotStaticEmbed = {
  code: string; title: string; category: 'mascot'; subjects: string[];
  mode: 'flickr' | 'banner' | 'official-cover'; media: 'photo' | 'illustration' | 'video-cover';
  imageUrl: string; href: string; sourcePage: string; termsUrl: string;
  publisher: string; credit: string; alt: string; caption: string; width: number; height: number;
  publishing: { imageHost: string; hrefHost: string; sourceHost: string; termsHost: string };
  evidence: { permissionQuote: string; identityQuote: string; checkedAt: string; reviewed: true };
  photoId?: string; author?: string; authorUrl?: string; oembedUrl?: string;
  videoId?: string; originalImageUrl?: string; mandatoryHref?: string;
  localAsset?: { path: string; sha256: string; unmodified: true };
  characterRightsUrl?: string; characterCredit?: string; copyright?: string;
};
const common = ['code', 'title', 'category', 'subjects', 'mode', 'media', 'imageUrl', 'href', 'sourcePage', 'termsUrl', 'publisher', 'credit', 'alt', 'caption', 'width', 'height', 'publishing', 'evidence'];
const optional = ['characterRightsUrl', 'characterCredit', 'copyright'];
const modeKeys = { flickr: ['photoId', 'author', 'authorUrl', 'oembedUrl'], banner: ['originalImageUrl', 'mandatoryHref', 'localAsset'], 'official-cover': ['videoId', 'oembedUrl'] };
function object(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === 'object' && !Array.isArray(value)); }
function text(value: unknown): value is string { return typeof value === 'string' && value === value.trim() && Boolean(value) && !/[\u0000-\u001f\u007f]/.test(value); }
function keys(value: Record<string, unknown>, allowed: string[]): boolean { return Object.keys(value).every(key => allowed.includes(key)); }
function https(value: unknown): URL | null {
  if (!text(value) || /[\\\s]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && url.href === value ? url : null;
  } catch { return null; }
}
function host(value: unknown, expected: unknown): boolean { return Boolean(https(value) && https(value)!.hostname === expected); }
function oembed(value: unknown, hostname: string, pathname: string, href: string): boolean {
  const url = https(value);
  return Boolean(url && url.hostname === hostname && url.pathname === pathname && !url.hash
    && url.searchParams.get('url') === href && url.searchParams.get('format') === 'json'
    && [...url.searchParams].length === 2);
}
/** Structural review checks do not grant reuse rights. The checked-in evidence is the grant. */
function reviewed(value: unknown): value is MascotStaticEmbed {
  if (!object(value) || !['flickr', 'banner', 'official-cover'].includes(value.mode as string)) return false;
  const mode = value.mode as MascotStaticEmbed['mode'];
  // Reserved contract mode, not enabled: native oEmbed alone does not satisfy the
  // YouTube logo and 30-day metadata refresh requirements. Optional players remain separate.
  if (mode === 'official-cover') return false;
  if (!keys(value, [...common, ...optional, ...modeKeys[mode]]) || common.some(key => !(key in value))
    || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(value.code as string) || value.category !== 'mascot'
    || !['title', 'imageUrl', 'href', 'sourcePage', 'termsUrl', 'publisher', 'credit', 'alt', 'caption'].every(key => text(value[key]))
    || !['width', 'height'].every(key => Number.isSafeInteger(value[key]) && (value[key] as number) > 0 && (value[key] as number) <= 20000)) return false;
  const guide = getLocalGuide(value.code as string);
  const matches = guide && guide.code === value.code ? guide.items.filter(item => item.title === value.title) : [];
  if (matches.length !== 1 || matches[0].category !== 'mascot') return false;
  const subjects = value.subjects;
  const evidence = value.evidence;
  const publishing = value.publishing;
  if (!Array.isArray(subjects) || !subjects.length || !subjects.every(text) || new Set(subjects).size !== subjects.length
    || !subjects.some(subject => (value.title as string).includes(subject))
    || !object(evidence) || !keys(evidence, ['permissionQuote', 'identityQuote', 'checkedAt', 'reviewed'])
    || evidence.reviewed !== true || !text(evidence.permissionQuote) || !text(evidence.identityQuote)
    || !/^\d{4}-\d{2}-\d{2}$/.test(evidence.checkedAt as string)
    || !subjects.every(subject => (evidence.identityQuote as string).includes(subject) && (value.alt as string).includes(subject))
    || !object(publishing) || !keys(publishing, ['imageHost', 'hrefHost', 'sourceHost', 'termsHost'])
    || !host(value.href, publishing.hrefHost) || !host(value.sourcePage, publishing.sourceHost) || !host(value.termsUrl, publishing.termsHost)) return false;
  if ((value.characterRightsUrl !== undefined || value.characterCredit !== undefined)
    && (!https(value.characterRightsUrl) || !text(value.characterCredit))) return false;
  if (value.copyright !== undefined && !text(value.copyright)) return false;
  const image = https(value.imageUrl);
  if (image && (image.hostname !== publishing.imageHost || image.search || image.hash || !/\.(?:jpg|jpeg|png|gif|webp)$/i.test(image.pathname))) return false;
  if (mode === 'flickr') {
    if (!image || image.hostname !== 'live.staticflickr.com' || !['photo', 'illustration'].includes(value.media as string)
      || !text(value.photoId) || !/^\d+$/.test(value.photoId) || !text(value.author) || !https(value.authorUrl)
      || !new RegExp(`^https://www\\.flickr\\.com/photos/[^/?#]+/${value.photoId}/$`).test(value.href as string)
      || value.sourcePage !== value.href || value.authorUrl !== (value.href as string).replace(`${value.photoId}/`, '')
      || !new RegExp(`^/\\d+/${value.photoId}_[a-f0-9]+(?:_[a-z0-9]+)?\\.(?:jpg|png)$`).test(image.pathname)
      || !oembed(value.oembedUrl, 'www.flickr.com', '/services/oembed/', value.href as string)) return false;
  } else if (mode === 'banner') {
    const original = https(value.originalImageUrl);
    if (!original || original.search || original.hash || !/\.(?:gif|png|jpg|jpeg|webp)$/i.test(original.pathname)
      || value.media !== 'illustration' || value.mandatoryHref !== value.href) return false;
    if (value.localAsset !== undefined) {
      const asset = value.localAsset;
      if (!object(asset) || !keys(asset, ['path', 'sha256', 'unmodified']) || asset.path !== value.imageUrl
        || !/^\/mascot-banners\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:gif|png|jpg)$/.test(asset.path as string)
        || !/^[a-f0-9]{64}$/.test(asset.sha256 as string) || asset.unmodified !== true || publishing.imageHost !== 'local' || image) return false;
    } else if (!image || value.imageUrl !== value.originalImageUrl) return false;
  } else {
    if (!image || image.hostname !== 'i.ytimg.com' || value.media !== 'video-cover' || !text(value.videoId)
      || !/^[A-Za-z0-9_-]{11}$/.test(value.videoId)
      || value.href !== `https://www.youtube.com/watch?v=${value.videoId}`
      || !new RegExp(`^/vi/${value.videoId}/[a-zA-Z0-9_-]+\\.jpg$`).test(image.pathname)
      || !oembed(value.oembedUrl, 'www.youtube.com', '/oembed', value.href as string)) return false;
  }
  return true;
}
function signature(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(signature).join(',')}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${signature(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function copy(value: MascotStaticEmbed): MascotStaticEmbed { return JSON.parse(JSON.stringify(value)) as MascotStaticEmbed; }
const supplied: unknown = JSON.parse(manifestJson);
const reviewedRecords = Array.isArray(supplied) ? supplied.filter(reviewed).map(copy) : [];
// Ambiguous bindings or reused works fail closed, including duplicate checked-in records.
const approved = reviewedRecords.filter(item => reviewedRecords.filter(other =>
  other.code === item.code && other.title === item.title || other.imageUrl === item.imageUrl || other.sourcePage === item.sourcePage).length === 1);
const signatures = new Set(approved.map(signature));
/** No caller-supplied URL, mode, identity or metadata may widen the publishing allowlist. */
export function normalizeMascotStaticEmbeds(input: unknown): MascotStaticEmbed[] {
  if (!Array.isArray(input)) return [];
  const result: MascotStaticEmbed[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    if (!object(item) || !signatures.has(signature(item))) continue;
    const known = approved.find(value => value.code === item.code && value.title === item.title)!;
    const key = `${known.code}:${known.title}`;
    if (!seen.has(key)) { result.push(copy(known)); seen.add(key); }
  }
  return result;
}
export function getMascotStaticEmbeds(code: string): MascotStaticEmbed[] { return approved.filter(item => item.code === code).map(copy); }
function link(doc: Document, label: string, href: string): HTMLAnchorElement {
  const a = doc.createElement('a'); a.textContent = label; a.href = href;
  if (label) a.setAttribute('aria-label', `${label}（新分頁）`);
  a.target = '_blank'; a.rel = 'noopener noreferrer external'; return a;
}
/** Called only inside the actual matching story, after any local ArticlePhoto. */
export function appendMascotStaticEmbed(entry: HTMLElement, code: string, title: string, category: string,
  onFailure?: () => void, input: unknown = getMascotStaticEmbeds(code)): boolean {
  if (category !== 'mascot' || entry.tagName !== 'ARTICLE' || entry.id !== travelAnchor('guide', title)
    || entry.getAttribute('aria-label') !== title || !entry.querySelector('.lg-item-text')
    || entry.querySelector('.pf-article-photo, .lg-mascot-static-embed')) return false;
  const item = normalizeMascotStaticEmbeds(input).find(value => value.code === code && value.title === title);
  if (!item) return false;
  const doc = entry.ownerDocument;
  const figure = doc.createElement('figure'); figure.className = 'lg-mascot-static-embed';
  figure.dataset.mascotEmbed = `${code}:${title}`; figure.dataset.media = item.media;
  const destination = link(doc, '', item.href); destination.className = 'lg-mascot-static-link';
  destination.setAttribute('aria-label', `${item.alt}（${item.mode === 'official-cover' ? '在 YouTube 觀看官方影片' : '前往原發布頁'}，新分頁）`);
  const image = doc.createElement('img'); image.className = 'lg-mascot-static-image';
  image.alt = item.alt; image.width = item.width; image.height = item.height;
  image.loading = 'lazy'; image.decoding = 'async'; image.referrerPolicy = 'strict-origin-when-cross-origin';
  // Native size is an upper bound; CSS only scales proportionally on small screens.
  destination.style.maxWidth = `${item.width}px`;
  const caption = doc.createElement('figcaption');
  const description = doc.createElement('p'); description.className = 'lg-mascot-static-caption';
  description.textContent = item.mode === 'official-cover' ? `官方影片封面（非照片）：${item.caption}` : item.caption;
  const credit = doc.createElement('p'); credit.className = 'lg-mascot-static-credit';
  credit.append(item.credit);
  if (item.author && item.authorUrl) credit.append(' · ', link(doc, `作者：${item.author}`, item.authorUrl));
  if (item.copyright) credit.append(' · ', item.copyright);
  const sources = doc.createElement('p'); sources.className = 'lg-mascot-static-source';
  sources.append(link(doc, item.mode === 'flickr' ? 'Flickr 原發布頁' : item.mode === 'official-cover' ? '觀看官方影片' : '官方指定連結', item.href));
  if (item.sourcePage !== item.href) sources.append(' · ', link(doc, item.publisher, item.sourcePage));
  sources.append(' · ', link(doc, '使用條款', item.termsUrl));
  caption.append(description, credit, sources);
  if (item.characterRightsUrl && item.characterCredit) {
    const character = doc.createElement('p'); character.className = 'lg-mascot-static-character-credit';
    character.append(item.characterCredit, ' · ', link(doc, '角色條款', item.characterRightsUrl)); caption.append(character);
  }
  image.addEventListener('error', () => {
    destination.remove(); figure.dataset.failed = 'true'; delete figure.dataset.media;
    description.textContent = '圖片未能載入，請前往原發布頁。'; onFailure?.();
  }, { once: true });
  destination.append(image); figure.append(destination, caption);
  entry.querySelector('.lg-item-text')!.after(figure);
  image.src = item.localAsset ? import.meta.env.BASE_URL + item.imageUrl.slice(1) : item.imageUrl;
  return true;
}
