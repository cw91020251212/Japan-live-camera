import sightsJson from "../data/prefecture-sights.json?raw";

export type PrefectureSightLink = { readonly label: string; readonly url: string };

export type PrefectureSightVideo = {
  readonly title: string;
  readonly videoId: string;
  readonly url: string;
  readonly thumbnailUrl: string;
  readonly matchType: 'exact' | 'related_culture';
};

export type PrefectureSight = {
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly sourceName: string;
  readonly links?: readonly PrefectureSightLink[];
  readonly mapQuery?: string;
  readonly heritageId?: string;
  readonly video?: PrefectureSightVideo;
};

const parsed = JSON.parse(sightsJson) as Record<string, PrefectureSight[]>;
const sights: Readonly<Record<string, readonly PrefectureSight[]>> = Object.freeze(
  Object.fromEntries(
    Object.entries(parsed).map(([code, entries]) => [
      code,
      Object.freeze(entries.map((entry) => Object.freeze({
        ...entry,
        ...(entry.links ? { links: Object.freeze(entry.links.map((link) => Object.freeze(link))) } : {}),
        ...(entry.video ? { video: Object.freeze(entry.video) } : {}),
      }))),
    ]),
  ),
);
const EMPTY: readonly PrefectureSight[] = Object.freeze([]);

/** JIS two-digit prefecture code; unknown or malformed codes return no sights. */
export function getPrefectureSights(code: string): readonly PrefectureSight[] {
  return Object.prototype.hasOwnProperty.call(sights, code) ? sights[code] : EMPTY;
}
