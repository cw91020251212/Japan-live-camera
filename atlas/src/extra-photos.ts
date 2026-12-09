export type ExtraPhoto = {
  code: string;
  url: string;
  caption: string;
  alt: string;
  guideTitle?: string;
  author: string;
  sourceUrl: string;
  license: 'CC0 1.0' | '公有領域';
  licenseUrl: string;
  width: number;
  height: number;
};

// An eager glob lets parallel asset work arrive without a temporary data file.
// Vite includes the real JSON on the next build once it is present.
const datasets = import.meta.glob<unknown>('../data/extra-photos.json', { eager: true, import: 'default' });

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
    if (photo.license !== 'CC0 1.0' && photo.license !== '公有領域') continue;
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
      sourceUrl, license: photo.license, licenseUrl, width: photo.width, height: photo.height,
      ...(typeof photo.guideTitle === 'string' && photo.guideTitle.trim() ? { guideTitle: photo.guideTitle.trim() } : {}),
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

/** Caption and provenance stay below the complete, uncropped photograph. */
export function createExtraPhoto(photo: ExtraPhoto): HTMLElement {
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
  const provenance = document.createElement('p');
  provenance.className = 'pf-extra-provenance';
  const author = document.createElement('span');
  author.className = 'pf-extra-author';
  author.textContent = `攝影：${photo.author}`;
  provenance.append(author, ' · ', creditLink('照片來源', photo.sourceUrl, 'pf-extra-source'),
    ' · ', creditLink(photo.license, photo.licenseUrl, 'pf-extra-license'));
  caption.append(place, provenance);
  figure.append(image, caption);
  return figure;
}
