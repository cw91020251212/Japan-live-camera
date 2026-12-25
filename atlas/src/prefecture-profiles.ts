import {NAGANO_PHOTO} from './nagano-photo';
import {EXISTING_PREFECTURE_PHOTOS, PREFECTURE_PROFILES} from './prefecture-profiles.generated';
import {getPrefecturePhoto} from './prefecture-photos';

export type ProfilePhoto = {
  url: string;
  alt: string;
  credit: string;
  creditUrl: string;
  licenseUrl?: string;
};

export type ProfileRelatedLink = { label: string; url: string; note?: string };

export type PrefectureProfile = {
  intro: string;
  sourceUrl: string;
  sourceName: string;
  relatedLinks?: ProfileRelatedLink[];
  photo?: ProfilePhoto;
};

/** Local characteristics, not a promise that any camera shows the described scenes.
 * Every two-digit JIS prefecture code 01..47 has a reviewed JNTO-backed profile.
 * Photo provenance is independent of JNTO; its site images are not reused.
 */
export function getPrefectureProfile(code: string): PrefectureProfile {
  if (!Object.prototype.hasOwnProperty.call(PREFECTURE_PROFILES, code)) {
    throw new RangeError(`Invalid prefecture code: ${code}`);
  }
  const profile = PREFECTURE_PROFILES[code];
  const photo = code === '20' ? NAGANO_PHOTO : (EXISTING_PREFECTURE_PHOTOS[code] ?? getPrefecturePhoto(code));
  // Return independent objects so consumers cannot modify the shared editorial data.
  return {
    ...profile,
    ...(profile.relatedLinks ? {relatedLinks: profile.relatedLinks.map(link => ({...link}))} : {}),
    ...(photo ? {photo: {...photo}} : {}),
  };
}
