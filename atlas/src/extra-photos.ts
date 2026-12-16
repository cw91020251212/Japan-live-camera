type AttributionLicense = `CC BY${'' | '-SA'} ${'1.0' | '2.0' | '2.1' | '2.5' | '3.0' | '4.0'}`;

export type ExtraPhoto = {
  code: string;
  url: string;
  caption: string;
  alt: string;
  guideTitle?: string;
  role?: 'portrait' | 'photo';
  media?: 'illustration';
  attributionNote?: string;
  originalTitle?: string;
  author: string;
  sourceUrl: string;
  license: 'CC0 1.0' | '公有領域' | AttributionLicense;
  licenseUrl: string;
  width: number;
  height: number;
};

// An eager glob lets parallel asset work arrive without a temporary data file.
// Vite includes the real JSON on the next build once it is present.
const datasets = import.meta.glob<unknown>(['../data/extra-photos.json', '../data/local-guides.json'], { eager: true, import: 'default' });

let portraitGuides: Set<string> | undefined;
function isPortraitGuide(code: string, title: unknown): title is string {
  if (typeof title !== 'string' || !title.trim()) return false;
  if (!portraitGuides) {
    portraitGuides = new Set<string>();
    const guides = datasets['../data/local-guides.json'] as Record<string, { code: string; items: { category: string; title: string }[] }> | undefined;
    if (!guides) return false;
    for (const [county, guide] of Object.entries(guides)) {
      if (guide.code !== county || !Array.isArray(guide.items)) continue;
      for (const item of guide.items) {
        if ((item.category === 'people' || item.category === 'athlete') && typeof item.title === 'string' && item.title.trim()) {
          portraitGuides.add(`${county}:${item.title.trim()}`);
        }
      }
    }
  }
  return portraitGuides.has(`${code}:${title.trim()}`);
}

const portraitNotes = new Set(['保留全幅；縮小並轉為 WebP，未裁切。', '轉為 WebP，未裁切。']);
function isAttributionLicense(license: unknown, licenseUrl: unknown): license is AttributionLicense {
  if (typeof license !== 'string' || typeof licenseUrl !== 'string') return false;
  const label = /^CC (BY|BY-SA) (1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)$/.exec(license);
  const deed = /^https:\/\/creativecommons\.org\/licenses\/(by|by-sa)\/(1\.0|2\.0|2\.1|2\.5|3\.0|4\.0)\/(?:([a-z]{2}|igo)\/)?(?:deed\.[a-z]{2}(?:[_-][A-Za-z]{2,4})?)?$/.exec(licenseUrl);
  // Ported deeds retain the exact license code/version. 4.0 is international;
  // 2.1 exists only in Japan; the intergovernmental port only at 3.0.
  return Boolean(label && deed && label[1].toLowerCase() === deed[1] && label[2] === deed[2]
    && (deed[2] !== '2.1' || deed[3] === 'jp')
    && !(deed[3] && deed[2] === '4.0') && !(deed[3] === 'igo' && deed[2] !== '3.0'));
}

function safeExternal(value: unknown): string | null {
  if (typeof value !== 'string' || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

/** Ignore malformed records rather than showing broken images or unsafe links. */
export function normalizeExtraPhotos(input: unknown): ExtraPhoto[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const photos: ExtraPhoto[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const photo = item as Record<string, unknown>;
    if (typeof photo.code !== 'string' || !/^(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(photo.code)) continue;
    if (typeof photo.url !== 'string' || !/^\/photos\/extra-[a-zA-Z0-9._-]+\.webp$/.test(photo.url)) continue;
    if (!['caption', 'alt', 'author'].every(key => typeof photo[key] === 'string' && (photo[key] as string).trim())) continue;
    const legacyLicense = photo.license === 'CC0 1.0' || photo.license === '公有領域';
    if (!legacyLicense && !isAttributionLicense(photo.license, photo.licenseUrl)) continue;
    if (photo.role === 'portrait'
      && (!isPortraitGuide(photo.code, photo.guideTitle)
        || typeof photo.attributionNote !== 'string' || !portraitNotes.has(photo.attributionNote))) continue;
    if (!legacyLicense && photo.role !== 'portrait' && photo.role !== 'photo') continue;
    if (typeof photo.width !== 'number' || !Number.isSafeInteger(photo.width) || photo.width <= 0
      || typeof photo.height !== 'number' || !Number.isSafeInteger(photo.height) || photo.height <= 0) continue;
    const sourceUrl = safeExternal(photo.sourceUrl);
    const licenseUrl = safeExternal(photo.licenseUrl);
    const key = `${photo.code}:${photo.url}`;
    if (!sourceUrl || !licenseUrl || seen.has(key)) continue;
    seen.add(key);
    photos.push({
      code: photo.code, url: photo.url, caption: (photo.caption as string).trim(),
      alt: (photo.alt as string).trim(), author: (photo.author as string).trim(),
      sourceUrl, license: photo.license as ExtraPhoto['license'], licenseUrl, width: photo.width, height: photo.height,
      ...(typeof photo.guideTitle === 'string' && photo.guideTitle.trim() ? { guideTitle: photo.guideTitle.trim() } : {}),
      ...(typeof photo.originalTitle === 'string' && photo.originalTitle.trim() ? { originalTitle: photo.originalTitle.trim() } : {}),
      ...(photo.role === 'portrait' ? { role: photo.role, attributionNote: photo.attributionNote as string } : {}),
      ...(photo.role === 'portrait' && photo.media === 'illustration' ? { media: 'illustration' as const } : {}),
    });
  }
  return photos;
}

const photos = normalizeExtraPhotos(datasets['../data/extra-photos.json']);

export function getExtraPhotos(code: string): ExtraPhoto[] {
  return photos.filter(photo => photo.code === code).map(photo => ({ ...photo }));
}

function creditLink(label: string, url: string, className: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.className = className;
  link.textContent = label;
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer external';
  link.setAttribute('aria-label', `${label}（新分頁）`);
  return link;
}

export type PhotoCreditDescriptor = Pick<ExtraPhoto,
  'url' | 'caption' | 'alt' | 'author' | 'sourceUrl' | 'licenseUrl' | 'width' | 'height' | 'attributionNote' | 'originalTitle'
> & { license: string; media?: 'photo' | 'illustration' };

/** Full attribution remains available without interrupting the descriptive caption. */
export function createExtraPhoto(photo: PhotoCreditDescriptor): HTMLElement {
  const figure = document.createElement('figure');
  figure.className = 'pf-extra-photo';
  const image = document.createElement('img');
  image.className = 'pf-extra-image';
  image.src = import.meta.env.BASE_URL + photo.url.slice(1);
  image.alt = photo.alt;
  image.width = photo.width;
  image.height = photo.height;
  image.loading = 'lazy';
  image.decoding = 'async';
  const caption = document.createElement('figcaption');
  caption.className = 'pf-extra-caption';
  const place = document.createElement('p');
  place.className = 'pf-extra-place';
  place.textContent = photo.caption;
  const credits = document.createElement('details');
  credits.className = 'pf-extra-credits';
  const summary = document.createElement('summary');
  summary.textContent = photo.media === 'illustration' ? '圖片出處' : '攝影出處';
  const provenance = document.createElement('p');
  provenance.className = 'pf-extra-provenance';
  const author = document.createElement('span');
  author.className = 'pf-extra-author';
  author.textContent = `${photo.media === 'illustration' ? '作者' : '攝影'}：${photo.author}`;
  provenance.append(author, ' · ', creditLink(photo.originalTitle ? `原作：${photo.originalTitle}` : '照片來源', photo.sourceUrl, 'pf-extra-source'),
    ' · ', creditLink(photo.license, photo.licenseUrl, 'pf-extra-license'));
  credits.append(summary, provenance);
  if (photo.attributionNote) {
    const note = document.createElement('p');
    note.className = 'pf-extra-attribution-note';
    note.textContent = photo.attributionNote;
    credits.append(note);
  }
  if (photo.license.startsWith('CC BY-SA')) {
    const terms = document.createElement('p');
    terms.className = 'pf-extra-share-alike';
    terms.textContent = `本站照片沿用 ${photo.license}，依相同條款分享。`;
    credits.append(terms);
  }
  caption.append(place, credits);
  figure.append(image, caption);
  return figure;
}
