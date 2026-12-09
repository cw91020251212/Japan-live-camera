import sightsJson from "../data/prefecture-sights.json?raw";

export type PrefectureSight = {
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly sourceName: string;
};

const parsed = JSON.parse(sightsJson) as Record<string, PrefectureSight[]>;
const sights: Readonly<Record<string, readonly PrefectureSight[]>> = Object.freeze(
  Object.fromEntries(
    Object.entries(parsed).map(([code, entries]) => [
      code,
      Object.freeze(entries.map((entry) => Object.freeze(entry))),
    ]),
  ),
);
const EMPTY: readonly PrefectureSight[] = Object.freeze([]);

/** JIS two-digit prefecture code; unknown or malformed codes return no sights. */
export function getPrefectureSights(code: string): readonly PrefectureSight[] {
  return Object.prototype.hasOwnProperty.call(sights, code) ? sights[code] : EMPTY;
}
