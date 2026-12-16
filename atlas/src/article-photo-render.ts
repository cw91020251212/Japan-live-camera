import { createExtraPhoto, type PhotoCreditDescriptor } from './extra-photo-render';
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
