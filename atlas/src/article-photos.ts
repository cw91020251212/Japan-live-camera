import articleJson from '../data/article-photos.json?raw';
import intactApprovalsJson from '../data/article-intact-photo-approvals.json?raw';
import historyArticlesJson from '../data/history-articles.json?raw';
import guidesJson from '../data/local-guides.json?raw';
import sightsJson from '../data/prefecture-sights.json?raw';
import { createExtraPhoto, type PhotoCreditDescriptor } from './extra-photos';
import { travelAnchor } from './travel-anchor';
import './guide-inline-photos.css';

export type ArticlePhoto = {
  code: string;
  kind: 'guide' | 'sight';
  title: string;
  photo: PhotoCreditDescriptor & { media?: 'photo' | 'illustration' };
  /** Independently reviewed physical place in a people story, never a portrait. */
  context?: { place: string; sourceUrl: string };
  rights: {
    basis: 'open' | 'attribution' | 'official';
    termsUrl: string;
    creditLine?: string;
    characterRightsUrl?: string;
    /** Explicit labelled record: 權利人：…；許可範圍：…；署名：… */
    characterCredit?: string;
    grantVerified?: boolean;
    /** Individually reviewed complete documentary photo, never a portrait/design grant. */
    intactPhoto?: true;
    sourceSha256?: string;
    sourceImageUrl?: string;
    useContext?: 'noncommercial-cultural-travel-education';
  };
};

const guides = JSON.parse(guidesJson) as Record<string, { code: string; items: { title: string; category: string; url: string; extraSource?: { url: string } }[] }>;
const sights = JSON.parse(sightsJson) as Record<string, { name: string }[]>;
// Do not re-import an existing original under a different article filename.
const existingOriginals = new Set<string>();
const existingImages = new Set<string>();
const existing = import.meta.glob<unknown>(['../data/extra-photos.json', '../data/prefecture-profile-photos.json', '../data/sight-photos.json'], { eager: true, import: 'default' });
function indexExisting(value: unknown): void {
  if (Array.isArray(value)) { value.forEach(indexExisting); return; }
  if (!object(value)) return;
  for (const key of ['sourceUrl', 'creditUrl']) {
    const source = https(value[key]);
    if (source) existingOriginals.add(source);
  }
  if (typeof value.url === 'string' && value.url.startsWith('/photos/')) existingImages.add(value.url);
  Object.values(value).forEach(indexExisting);
}
Object.values(existing).forEach(indexExisting);
function category(code: string, kind: ArticlePhoto['kind'], title: string): string | undefined {
  if (kind === 'sight') return sights[code]?.filter(item => item.name === title).length === 1 ? 'sight' : undefined;
  if (guides[code]?.code !== code) return undefined;
  const matches = guides[code].items.filter(item => item.title === title);
  return matches.length === 1 ? matches[0].category : undefined;
}
function object(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}
function text(value: unknown): value is string { return typeof value === 'string' && Boolean(value.trim()); }
function https(value: unknown): string | null {
  if (!text(value) || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
function keys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every(key => allowed.includes(key));
}
function signature(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(signature).join(',')}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${signature(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
const restrictedCodes: Record<string, string> = {
  '02': 'by-nc-nd', '03': 'by-nc-sa', '10': 'by-nc-nd', '15': 'by-nd', '17': 'by-nd',
  '26': 'by-nd', '27': 'by-nd', '30': 'by-nd', '32': 'by-nd', '36': 'by-nd', '44': 'by-nc',
};
const intactApprovals: unknown = JSON.parse(intactApprovalsJson);
const approvedIntact = Array.isArray(intactApprovals) ? intactApprovals : [];
// Caller-supplied flags/hashes do not approve a record. Bind all fields to the
// separately reviewed import manifest, including sources, pixels and full credits.
const intactSignatures = new Set(approvedIntact.filter(item => object(item)
  && approvedIntact.filter(other => object(other) && (other.code === item.code
    || object(other.photo) && object(item.photo) && (other.photo.sourceUrl === item.photo.sourceUrl || other.photo.url === item.photo.url))).length === 1).map(signature));
// Populated only from immutable imported rows that passed the exact raw proof.
// Never register caller input: every normalized field remains bound to that proof.
const normalizedIntactSignatures = new Set<string>();
const normalizedPhotoSignatures = new Set<string>();
function approvedIntactPhoto(item: Record<string, unknown>, p: Record<string, unknown>, r: Record<string, unknown>): boolean {
  const license = restrictedCodes[item.code as string];
  return Boolean(license && item.kind === 'guide' && category(item.code as string, 'guide', item.title as string) === 'mascot'
    && item.context === undefined && p.media === 'photo' && r.basis === 'attribution' && r.intactPhoto === true
    && r.grantVerified === undefined && r.useContext === 'noncommercial-cultural-travel-education'
    && typeof r.sourceSha256 === 'string' && /^[a-f0-9]{64}$/.test(r.sourceSha256) && !/^0{64}$/.test(r.sourceSha256)
    // Canonical manifest identity, not a browser URL: Pages must not prefix it.
    && p.url === ['', 'photos', `article-${item.code}-intact-${r.sourceSha256}.jpg`].join('/')
    && text(p.originalTitle) && text(p.attributionNote) && text(r.creditLine)
    && https(r.sourceImageUrl)?.startsWith('https://live.staticflickr.com/')
    && text(p.license) && p.license.includes(`CC ${license.toUpperCase()} 2.0`)
    && typeof p.licenseUrl === 'string' && new RegExp(`^https://creativecommons\\.org/licenses/${license}/2\\.0/(?:deed\\.en|legalcode\\.en)?$`).test(p.licenseUrl)
    && r.termsUrl === p.licenseUrl && (intactSignatures.has(signature(item)) || normalizedIntactSignatures.has(signature(item))));
}
function characterCredit(value: unknown): value is string {
  return text(value) && /^權利人：[^；\n]+；許可範圍：[^；\n]+；署名：[^；\n]+$/.test(value.trim())
    && value.trim().split('；').every(part => Boolean(part.split('：').slice(1).join('：').trim()));
}
function pairedLicense(license: string, url: string, basis: ArticlePhoto['rights']['basis']): boolean {
  if (basis === 'open') {
    return license === 'CC0 1.0' && /^https:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.test(url)
      || license === '公有領域' && /^https:\/\/creativecommons\.org\/publicdomain\/mark\/1\.0\/(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.test(url);
  }
  if (basis === 'official') return !/\bCC(?:0|\s|[-/])|creative\s+commons|公有領域|public\s*domain|\bPD\b/i.test(license);
  const label = /^CC (BY|BY-SA) (1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)$/.exec(license);
  const deed = /^https:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/(1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)\/(?:([a-z]{2}|igo)\/)?(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.exec(url);
  return Boolean(label && deed && label[1].toLowerCase() === deed[1] && label[2] === deed[2]
    // Historical 2.1 is Japan's port, not an unported/international version.
    && (deed[2] !== '2.1' || deed[3] === 'jp')
    && !(deed[3] && deed[2] === '4.0') && !(deed[3] === 'igo' && deed[2] !== '3.0'));
}

/** Only reviewed original works belong here. This validates records, not remote grants;
 * editors must verify the original work, location and quoted permission before import. */
function normalizeArticlePhotosInternal(input: unknown, allowSanitizedSource = false): ArticlePhoto[] {
  if (!Array.isArray(input)) return [];
  const result: ArticlePhoto[] = [];
  const targets = new Set<string>();
  const urls = new Set<string>();
  const originals = new Set<string>();
  for (const item of input) {
    if (!object(item) || !keys(item, ['code', 'kind', 'title', 'photo', 'rights', 'context'])
      || !text(item.code) || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(item.code)
      || (item.kind !== 'guide' && item.kind !== 'sight') || !text(item.title)) continue;
    const targetCategory = category(item.code, item.kind, item.title);
    if (!targetCategory) continue;
    const personStory = targetCategory === 'people' || targetCategory === 'athlete';
    let context: ArticlePhoto['context'];
    if (personStory || item.context !== undefined) {
      const venue = item.context;
      const guide = guides[item.code]?.items.find(entry => entry.title === item.title);
      if (!personStory || item.kind !== 'guide' || !object(venue) || !keys(venue, ['place', 'sourceUrl']) || !text(venue.place)) continue;
      const sourceUrl = https(venue.sourceUrl);
      if (!sourceUrl || !guide || ![guide.url, guide.extraSource?.url].some(url => https(url) === sourceUrl)) continue;
      context = { place: venue.place.trim(), sourceUrl };
    }
    const p = item.photo;
    const r = item.rights;
    if (!object(p) || !object(r)
      || !keys(p, ['url', 'caption', 'alt', 'author', 'sourceUrl', 'license', 'licenseUrl', 'attributionNote', 'originalTitle', 'width', 'height', 'media'])
      || !keys(r, ['basis', 'evidence', 'termsUrl', 'creditLine', 'characterRightsUrl', 'characterCredit', 'grantVerified', 'intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext'])) continue;
    if (!text(p.url) || !new RegExp(`^/photos/article-${item.code}-[a-z0-9]+(?:-[a-z0-9]+)*\\.(?:webp|jpg|png)$(?![\\s\\S])`).test(p.url)
      || !['caption', 'alt', 'author', 'license'].every(key => text(p[key]))
      || !['width', 'height'].every(key => typeof p[key] === 'number' && Number.isSafeInteger(p[key]) && (p[key] as number) > 0)
      || !['open', 'attribution', 'official'].includes(r.basis as string)
      || Object.hasOwn(r, 'evidence') && !text(r.evidence)
      || !Object.hasOwn(r, 'evidence') && !allowSanitizedSource && !normalizedPhotoSignatures.has(signature(item))) continue;
    if (context && (!(p.caption as string).includes(context.place) || !(p.alt as string).includes(context.place) || p.media === 'illustration')) continue;
    if (['attributionNote', 'originalTitle'].some(key => p[key] !== undefined && !text(p[key]))
      || p.media !== undefined && !['photo', 'illustration'].includes(p.media as string)
      || r.creditLine !== undefined && !text(r.creditLine)
      || r.grantVerified !== undefined && typeof r.grantVerified !== 'boolean') continue;
    const sourceUrl = https(p.sourceUrl);
    const licenseUrl = https(p.licenseUrl);
    const termsUrl = https(r.termsUrl);
    const intact = approvedIntactPhoto(item, p, r);
    if (['intactPhoto', 'sourceSha256', 'sourceImageUrl', 'useContext'].some(key => r[key] !== undefined) && !intact) continue;
    if (!sourceUrl || !licenseUrl || !termsUrl || (!intact && !pairedLicense(p.license as string, licenseUrl, r.basis as ArticlePhoto['rights']['basis']))) continue;
    if (p.license !== (p.license as string).trim() || existingOriginals.has(sourceUrl) || existingImages.has(p.url)) continue;
    // Government/Commons hosts are not permission. Official grants need explicit review,
    // a specific permission URL (not an unrelated license link), and the quoted evidence.
    if (r.basis === 'official' && (r.grantVerified !== true || licenseUrl !== termsUrl || (new URL(termsUrl).pathname === '/' && new URL(termsUrl).hash !== '#terms'))) continue;
    const needsCharacter = targetCategory === 'mascot' || r.characterRightsUrl !== undefined || r.characterCredit !== undefined;
    const characterRightsUrl = https(r.characterRightsUrl);
    if (needsCharacter && (!characterRightsUrl || !characterCredit(r.characterCredit))) continue;
    const target = `${item.code}:${item.kind}:${item.title}`;
    if (targets.has(target) || urls.has(p.url) || originals.has(sourceUrl)) continue;
    targets.add(target); urls.add(p.url); originals.add(sourceUrl);
    result.push({
      code: item.code, kind: item.kind, title: item.title,
      ...(context ? { context } : {}),
      photo: { url: p.url, caption: (p.caption as string).trim(), alt: (p.alt as string).trim(),
        author: (p.author as string).trim(), sourceUrl, license: p.license as string, licenseUrl,
        width: p.width as number, height: p.height as number,
        ...(p.attributionNote ? { attributionNote: (p.attributionNote as string).trim() } : {}),
        ...(p.originalTitle ? { originalTitle: (p.originalTitle as string).trim() } : {}),
        ...(p.media ? { media: p.media as 'photo' | 'illustration' } : {}) },
      rights: { basis: r.basis as ArticlePhoto['rights']['basis'], termsUrl,
        ...(r.creditLine ? { creditLine: (r.creditLine as string).trim() } : {}),
        ...(needsCharacter ? { characterRightsUrl: characterRightsUrl!, characterCredit: (r.characterCredit as string).trim() } : {}),
        ...(typeof r.grantVerified === 'boolean' ? { grantVerified: r.grantVerified } : {}),
        ...(intact ? { intactPhoto: true as const, sourceSha256: r.sourceSha256 as string,
          sourceImageUrl: r.sourceImageUrl as string, useContext: 'noncommercial-cultural-travel-education' as const } : {}) },
    });
  }
  return result;
}
export function normalizeArticlePhotos(input: unknown): ArticlePhoto[] {
  return normalizeArticlePhotosInternal(input);
}
const photos = normalizeArticlePhotosInternal(JSON.parse(articleJson), true);
photos.forEach(item => normalizedPhotoSignatures.add(signature(item)));
photos.filter(item => item.rights.intactPhoto).forEach(item => normalizedIntactSignatures.add(signature(item)));
const historyRows: unknown = JSON.parse(historyArticlesJson);
function registerHistoryPhotoSignatures(value: unknown): void {
  if (Array.isArray(value)) { value.forEach(registerHistoryPhotoSignatures); return; }
  if (!object(value)) return;
  if (Array.isArray(value.photos)) for (const photo of value.photos) {
    if (object(photo) && object(photo.article)) {
      const normalized = normalizeArticlePhotosInternal([photo.article], true);
      normalized.forEach(item => {
        normalizedPhotoSignatures.add(signature(item));
        if (item.rights.intactPhoto) normalizedIntactSignatures.add(signature(item));
      });
    }
  }
  Object.values(value).forEach(registerHistoryPhotoSignatures);
}
registerHistoryPhotoSignatures(historyRows);
export function getArticlePhotos(code: string): ArticlePhoto[] {
  return photos.filter(item => item.code === code).map(item => ({ ...item, photo: { ...item.photo }, rights: { ...item.rights }, ...(item.context ? { context: { ...item.context } } : {}) }));
}
function link(label: string, url: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.textContent = label; a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer external';
  a.setAttribute('aria-label', `${label}（新分頁）`);
  return a;
}
function appendCreditLine(parent: HTMLElement, item: ArticlePhoto): void {
  if (!item.rights.creditLine) return;
  const credit = document.createElement('p');
  credit.className = 'pf-article-creditline';
  credit.textContent = item.rights.creditLine;
  parent.append(credit);
}
/** Shared by the article card and central provenance: never shorten character credits. */
export function appendArticleRightsCredits(parent: HTMLElement, item: ArticlePhoto, includeCreditLine = true): void {
  const rights = item.rights;
  const note = document.createElement('p');
  note.className = 'pf-article-rights';
  // Evidence contains private editorial quotes, paths and verification notes, not reader copy.
  note.append(link('使用條款', rights.termsUrl));
  parent.append(note);
  if (includeCreditLine) appendCreditLine(parent, item);
  if (rights.intactPhoto) {
    const scope = document.createElement('p');
    scope.className = 'pf-article-intact-scope';
    scope.textContent = '完整照片未修改；本站僅作非商業文化／旅遊教育介紹，不作廣告、商品或代言。攝影授權不等於官方角色設計許可。';
    parent.append(scope);
  }
  if (rights.characterRightsUrl && rights.characterCredit) {
    const character = document.createElement('p');
    character.className = 'pf-article-character-credit';
    character.append(rights.characterCredit, ' · ', link('角色使用條款', rights.characterRightsUrl));
    parent.append(character);
  }
}
export function createArticlePhoto(item: ArticlePhoto): HTMLElement {
  const figure = createExtraPhoto(item.photo);
  figure.classList.add('pf-article-photo', 'lg-inline-photo');
  figure.dataset.articlePhoto = `${item.code}:${item.kind}:${item.title}`;
  const image = figure.querySelector('img')!;
  image.className = 'lg-inline-image';
  if (item.rights.intactPhoto) {
    figure.classList.add('pf-article-intact-photo');
    image.style.maxWidth = `${item.photo.width}px`;
    const source = link('', item.photo.sourceUrl);
    source.className = 'pf-article-intact-source';
    source.setAttribute('aria-label', `原作：${item.photo.originalTitle}（新分頁）`);
    image.before(source); source.append(image);
  }
  if (item.photo.media === 'illustration') {
    figure.querySelector('summary')!.textContent = '圖片出處';
    figure.querySelector('.pf-extra-author')!.textContent = `作者：${item.photo.author}`;
  }
  const caption = figure.querySelector('figcaption')!;
  const disclosure = caption.querySelector('details')!;
  // Intact photos keep one linked attribution visible; full redundant credit and
  // use/change explanations remain available in the existing native disclosure.
  appendCreditLine(item.rights.intactPhoto ? disclosure : caption, item);
  if (item.rights.creditLine && !item.rights.intactPhoto) caption.insertBefore(caption.lastElementChild!, disclosure);
  if (item.rights.intactPhoto) {
    const provenance = document.createElement('p');
    provenance.className = 'pf-article-intact-provenance';
    const license = item.photo.license.match(/CC [A-Z-]+ 2\.0/)?.[0] ?? item.photo.license;
    provenance.append(`攝影：${item.photo.author} · `, link(`原作：${item.photo.originalTitle}`, item.photo.sourceUrl),
      ' · ', link(license, item.photo.licenseUrl));
    caption.insertBefore(provenance, disclosure);
    const label = document.createElement('p');
    label.className = 'pf-article-intact-label';
    label.textContent = '完整照片未修改；本站限非商業文化／旅遊教育使用。';
    disclosure.append(label);
  }
  appendArticleRightsCredits(disclosure, item, false);
  return figure;
}
/** Called inside renderItem, so the image follows this exact story, never the gallery. */
export function appendGuideArticlePhoto(entry: HTMLElement, code: string, title: string, itemCategory: string, input: unknown = getArticlePhotos(code)): void {
  if (category(code, 'guide', title) !== itemCategory || entry.getAttribute('aria-label') !== title) return;
  const item = normalizeArticlePhotos(input).find(item => item.code === code && item.kind === 'guide' && item.title === title);
  if (!item || entry.querySelector('.pf-article-photo')) return;
  entry.querySelector('.lg-item-text')?.after(createArticlePhoto(item));
}
/** Independent post-mount hook; existing sight-owned photos always win. */
export function bindSightArticlePhotos(page: HTMLElement, code: string, input: unknown = getArticlePhotos(code)): void {
  for (const item of normalizeArticlePhotos(input)) {
    if (item.code !== code || item.kind !== 'sight') continue;
    const entries = Array.from(page.querySelectorAll<HTMLElement>('.pf-sight')).filter(entry =>
      entry.getAttribute('aria-label') === item.title && entry.id === travelAnchor('sight', item.title));
    if (entries.length !== 1 || entries[0].querySelector('.pf-sight-photo, .pf-article-photo')) continue;
    const src = import.meta.env.BASE_URL + item.photo.url.slice(1);
    if (Array.from(page.querySelectorAll('img')).some(image => image.getAttribute('src') === src)) continue;
    const textNode = entries[0].querySelector('.pf-sight-description');
    if (!textNode) continue;
    const figure = createArticlePhoto(item);
    figure.classList.add('pf-sight-photo');
    textNode.after(figure);
  }
}
