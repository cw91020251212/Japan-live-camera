import sights from '../data/prefecture-sights.json';
import bindings from '../data/sight-photos.json';
import { normalizeExtraPhotos, type ExtraPhoto } from './extra-photos';
import { getLocalGuide } from './local-guide-data';
import { renderSightPhoto, type SightPhotoBinding, type SightSummary } from './sight-photo-render';

export type { SightPhotoBinding };

type Sight = SightSummary;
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
      || Object.hasOwn(item, 'evidence') && (typeof item.evidence !== 'string' || !item.evidence.trim())) continue;
    const key = `${item.code}:${item.sightUrl}`;
    if (seen.has(key)) continue;
    const identity = { code: item.code, sightName: item.sightName as string, sightUrl: item.sightUrl as string,
      matchTitle: item.matchTitle };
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
  return renderSightPhoto(code, sight, photos, isScenery, input, hero, page);
}
