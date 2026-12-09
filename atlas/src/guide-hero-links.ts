import linksJson from '../data/guide-hero-links.json?raw';
import { EXISTING_PREFECTURE_PHOTOS } from './prefecture-profiles.generated';
import { getPrefecturePhoto } from './prefecture-photos';
import { NAGANO_PHOTO } from './nagano-photo';
import type { ProfilePhoto } from './prefecture-profiles';

const links: Record<string, unknown> = JSON.parse(linksJson);

/** Exact-subject editorial allowlist; custom or replaced heroes never inherit it. */
export function getGuideHeroTitle(code: string, photo: ProfilePhoto | undefined): string | undefined {
  if (!Object.hasOwn(links, code) || !photo) return undefined;
  const original = code === '20' ? NAGANO_PHOTO : (EXISTING_PREFECTURE_PHOTOS[code] ?? getPrefecturePhoto(code));
  if (!original || (['url', 'alt', 'credit', 'creditUrl', 'licenseUrl'] as const).some(key => photo[key] !== original[key])) return undefined;
  const title = links[code];
  return typeof title === 'string' && title.trim() ? title.trim() : undefined;
}
