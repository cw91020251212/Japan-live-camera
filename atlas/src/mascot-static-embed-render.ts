import './mascot-static-embeds.css';

export type MascotStaticEmbed = {
  code: string; title: string; category: 'mascot'; subjects: string[];
  mode: 'flickr' | 'banner' | 'official-cover'; media: 'photo' | 'illustration' | 'video-cover';
  imageUrl: string; href: string; sourcePage: string; termsUrl: string;
  publisher: string; credit: string; alt: string; caption: string; width: number; height: number;
  publishing: { imageHost: string; hrefHost: string; sourceHost: string; termsHost: string };
  photoId?: string; author?: string; authorUrl?: string; oembedUrl?: string;
  videoId?: string; originalImageUrl?: string; mandatoryHref?: string;
  localAsset?: { path: string; sha256: string; unmodified: true };
  characterRightsUrl?: string; characterCredit?: string; copyright?: string;
};

function link(doc: Document, label: string, href: string): HTMLAnchorElement {
  const a = doc.createElement('a'); a.textContent = label; a.href = href;
  if (label) a.setAttribute('aria-label', `${label}（新分頁）`);
  a.target = '_blank'; a.rel = 'noopener noreferrer external'; return a;
}

export function renderMascotStaticEmbed(entry: HTMLElement, item: MascotStaticEmbed, onFailure?: () => void): boolean {
  const doc = entry.ownerDocument;
  const figure = doc.createElement('figure'); figure.className = 'lg-mascot-static-embed';
  figure.dataset.mascotEmbed = `${item.code}:${item.title}`; figure.dataset.media = item.media;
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
