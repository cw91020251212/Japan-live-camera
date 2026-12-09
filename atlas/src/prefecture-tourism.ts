import directory from '../data/prefecture-tourism.json?raw';

export type LocalTourism = Readonly<{url: string; language: 'zh-Hant' | 'ja' | 'en'}>;
const records: Readonly<Record<string, LocalTourism>> = JSON.parse(directory);

/** Visitor-facing prefectural portals, separate from the national JNTO guide and camera resources. */
export function getLocalTourism(code: string): LocalTourism | undefined {
  return Object.hasOwn(records, code) ? records[code] : undefined;
}
