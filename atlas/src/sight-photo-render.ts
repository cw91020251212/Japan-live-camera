import { createExtraPhoto, type ExtraPhoto } from './extra-photo-render';

export type SightPhotoBinding = {
  code: string;
  sightName: string;
  sightUrl: string;
  matchTitle: string;
} & ({ photoUrl: string; photo?: never } | { photo: ExtraPhoto; photoUrl?: never });

export type SightSummary = { name: string; url: string };

/** Shared scenes link to their sole credited figure; only sight-exclusive photos are created here. */
export function renderSightPhoto(
  code: string,
  sight: SightSummary,
  photos: readonly ExtraPhoto[],
  isScenery: (photo: ExtraPhoto) => boolean,
  input: readonly SightPhotoBinding[],
  hero?: { url: string; figure: HTMLElement },
  page?: HTMLElement,
): HTMLElement | undefined {
  const binding = input.find(item => item.code === code && item.sightName === sight.name && item.sightUrl === sight.url);
  if (!binding) return undefined;
  const photo = binding.photo ?? photos.find(photo => photo.code === code && photo.url === binding.photoUrl && isScenery(photo));
  const heroMatches = Boolean(binding.photoUrl && hero && (hero.url === binding.photoUrl
    || hero.url === import.meta.env.BASE_URL + binding.photoUrl.slice(1)));
  if (!photo && !heroMatches) return undefined;
  const url = photo ? import.meta.env.BASE_URL + photo.url.slice(1) : hero!.figure.querySelector('img')?.getAttribute('src');
  const canonical = page && Array.from(page.querySelectorAll<HTMLImageElement>('figure img'))
    .find(image => new URL(image.src, page.ownerDocument.baseURI).href === new URL(url!, page.ownerDocument.baseURI).href)?.closest('figure')
    || (heroMatches ? hero!.figure : undefined);
  if (canonical) {
    canonical.classList.add('pf-sight-shared');
    const caption = canonical.querySelector('figcaption[id]');
    if (!caption) return undefined;
    const image = canonical.querySelector<HTMLImageElement>('img');
    image?.addEventListener('error', () => image.remove(), { once: true });
    const row = document.createElement('p');
    row.className = 'pf-sight-photo-link';
    const link = document.createElement('a');
    link.className = 'lg-source';
    link.href = `#${caption.id}`;
    link.textContent = `看實景相片（${binding.matchTitle}）`;
    row.append(link);
    return row;
  }
  if (!photo) return undefined;
  const figure = createExtraPhoto(photo);
  figure.classList.add('pf-sight-photo');
  const image = figure.querySelector('img')!;
  image.loading = 'lazy';
  image.decoding = 'async';
  // Retain the caption and attribution in their bound paragraph if an image fails.
  image.addEventListener('error', () => image.remove(), { once: true });
  return figure;
}
