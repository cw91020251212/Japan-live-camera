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

export type PhotoCreditDescriptor = Pick<ExtraPhoto,
  'url' | 'caption' | 'alt' | 'author' | 'sourceUrl' | 'licenseUrl' | 'width' | 'height' | 'attributionNote' | 'originalTitle'
> & { license: string; media?: 'photo' | 'illustration' };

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
