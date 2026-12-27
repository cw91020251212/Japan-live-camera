import guideJson from '../data/local-guides.json?raw';
import populationJson from '../data/prefecture-population.json?raw';
import areaJson from '../data/prefecture-area.json?raw';
export type GuideSource = { sourceLabel: string; url: string };
export type GuideAccess = GuideSource & { text: string };
export type GuideArea = GuideAccess & { id: string; title: string };
export type GuideItem = GuideAccess & { category: string; title: string; area?: string; destination?: boolean; detail?: string; extraSource?: GuideSource; video?: { title: string; videoId: string } };
export type GuideCard = {
  code: string; reading: string; capital: string; access: GuideAccess; items: GuideItem[];
  areas?: GuideArea[];
};
export type LocalGuide = GuideCard & {
  population: GuideSource & { persons: number; asOf: string };
  area: GuideSource & { squareKilometers: number; asOf: string; isReferenceValue: boolean };
};
// Imported only by the lazy prefecture route: no tourism payload on the camera map or home page.
const cards: Record<string, GuideCard> = JSON.parse(guideJson);
const census: { asOf: string; unit: string; sourceUrl: string; values: Record<string, number> } = JSON.parse(populationJson);
const areaData: { asOf: string; unit: string; sourceName: string; sourceUrl: string; values: Record<string, number>; referenceCodes: string[] } = JSON.parse(areaJson);
function isPublicHttps(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || /[\\\u0000-\u001f\u007f]/.test(value)) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && Boolean(url.hostname); }
  catch { return false; }
}
export function getLocalGuide(code: string): LocalGuide | undefined {
  if (!/^\d{2}$/.test(code) || !Object.hasOwn(cards, code) || !Object.hasOwn(census.values, code) || !Object.hasOwn(areaData.values, code)) return undefined;
  const persons = census.values[code];
  if (census.unit !== '人' || !Number.isSafeInteger(persons) || persons <= 0) return undefined;
  const squareKilometers = areaData.values[code];
  const isReferenceValue = areaData.referenceCodes.includes(code);
  if (areaData.unit !== '平方公里' || !/^\d{4}-\d{2}-\d{2}$/.test(areaData.asOf) || !Number.isFinite(squareKilometers) || squareKilometers <= 0
    || Math.abs(Math.round(squareKilometers * 100) - squareKilometers * 100) > 1e-7 || !areaData.sourceName.trim() || !isPublicHttps(areaData.sourceUrl)) return undefined;
  return { ...cards[code], population: { persons, asOf: census.asOf, sourceLabel: '日本總務省統計局・國勢調查', url: census.sourceUrl },
    area: { squareKilometers, asOf: areaData.asOf, sourceLabel: areaData.sourceName, url: areaData.sourceUrl, isReferenceValue } };
}
