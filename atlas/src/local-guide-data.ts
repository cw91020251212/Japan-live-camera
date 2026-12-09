import guideJson from '../data/local-guides.json?raw';
import populationJson from '../data/prefecture-population.json?raw';

export type GuideSource = { sourceLabel: string; url: string };
export type GuideAccess = GuideSource & { text: string };
export type GuideArea = GuideAccess & { id: string; title: string };
export type GuideItem = GuideAccess & { category: string; title: string; area?: string; destination?: boolean; detail?: string; extraSource?: GuideSource };
export type GuideCard = {
  code: string; reading: string; capital: string; access: GuideAccess; items: GuideItem[];
  areas?: GuideArea[];
};
export type LocalGuide = GuideCard & {
  population: GuideSource & { persons: number; asOf: string };
};

// Imported only by the lazy prefecture route: no tourism payload on the camera map or home page.
const cards: Record<string, GuideCard> = JSON.parse(guideJson);
const census: { asOf: string; unit: string; sourceUrl: string; values: Record<string, number> } = JSON.parse(populationJson);
export function getLocalGuide(code: string): LocalGuide | undefined {
  if (!/^\d{2}$/.test(code) || !Object.hasOwn(cards, code) || !Object.hasOwn(census.values, code)) return undefined;
  const persons = census.values[code];
  if (census.unit !== '人' || !Number.isSafeInteger(persons) || persons <= 0) return undefined;
  return { ...cards[code], population: { persons, asOf: census.asOf, sourceLabel: '日本總務省統計局・國勢調查', url: census.sourceUrl } };
}
