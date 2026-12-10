import sights from '../data/prefecture-sights.json';
import bindings from '../data/sight-photos.json';
import { createExtraPhoto, normalizeExtraPhotos, type ExtraPhoto } from './extra-photos';
import { getLocalGuide } from './local-guide-data';

export type SightPhotoBinding = {
  code: string;
  sightName: string;
  sightUrl: string;
  matchTitle: string;
  evidence: string;
} & ({ photoUrl: string; photo?: never } | { photo: ExtraPhoto; photoUrl?: never });

type Sight = { name: string; url: string };
const canonicalSights: Record<string, Sight[]> = sights;

function isScenery(photo: ExtraPhoto): boolean {
  if (photo.role === 'portrait') return false;
  const guide = getLocalGuide(photo.code);
  return !guide?.items.some(item => ['people', 'athlete'].includes(item.category) && item.title === photo.guideTitle);
}

/** Explicit editorial identity only: no substring, neighboring-place or county fallback. */
export function normalizeSightPhotos(input: unknown): SightPhotoBinding[] {
  if (!Array.isArray(input)) return [];
  const result: SightPhotoBinding[] = [];
  const seen = new Set<string>();
  for (const value of input) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Record<string, unknown>;
    if (typeof item.code !== 'string' || !Object.hasOwn(canonicalSights, item.code)
      || !canonicalSights[item.code].some(sight => sight.name === item.sightName && sight.url === item.sightUrl)
      || typeof item.matchTitle !== 'string' || !item.matchTitle.trim()
      || typeof item.evidence !== 'string' || !item.evidence.trim()) continue;
    const key = `${item.code}:${item.sightUrl}`;
    if (seen.has(key)) continue;
    const identity = { code: item.code, sightName: item.sightName as string, sightUrl: item.sightUrl as string,
      matchTitle: item.matchTitle, evidence: item.evidence };
    if (typeof item.photoUrl === 'string' && item.photo === undefined) {
      // Resolution below requires an actual same-county photo, not merely a safe-looking URL.
      result.push({ ...identity, photoUrl: item.photoUrl });
    } else if (item.photoUrl === undefined) {
      const photo = normalizeExtraPhotos([item.photo])[0];
      if (!photo || photo.code !== item.code || !isScenery(photo)) continue;
      result.push({ ...identity, photo });
    } else continue;
    seen.add(key);
  }
  return result;
}

const sightPhotos = normalizeSightPhotos(bindings);

/** Shared scenes link to their sole credited figure; only sight-exclusive photos are created here. */
export function createSightPhoto(code: string, sight: Sight, photos: readonly ExtraPhoto[],
  hero?: { url: string; figure: HTMLElement }, input: readonly SightPhotoBinding[] = sightPhotos, page?: HTMLElement): HTMLElement | undefined {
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
