import guidesRaw from '../data/local-guides.json';
import historyRaw from '../data/history-articles.json';
import heritageRaw from '../data/world-heritage.json';
import sightsRaw from '../data/prefecture-sights.json';
import { CASTLES } from '../src/castle-data';
import { PLACE_LOCATIONS } from '../src/place-locations';
import { JAPAN_100_MOUNTAINS } from '../src/mountain-data';
import { describe, expect, it } from 'vitest';

type NamedItem = { name?: string; title?: string; destination?: boolean };
type Guide = { items?: NamedItem[] };
type Heritage = { id: string; zh: string; places: { label: string; lat: number; lon: number }[] };
type Article = { key: string; title: string };

function expectedPlaces(): Map<string, string> {
  const expected = new Map<string, string>();
  for (const [code, sights] of Object.entries(sightsRaw as Record<string, NamedItem[]>)) {
    sights.forEach((item, index) => expected.set(`sight:${code}:${index + 1}`, item.name ?? ''));
  }
  for (const [code, guide] of Object.entries(guidesRaw as Record<string, Guide>)) {
    guide.items?.forEach((item, index) => {
      if (item.destination === true) expected.set(`guide:${code}:${index + 1}`, item.title ?? '');
    });
  }
  CASTLES.forEach(castle => expected.set(`castle:${castle.id}`, castle.name));
  JAPAN_100_MOUNTAINS.forEach(mountain => expected.set(`mountain:${mountain.id}`, mountain.name));
  (heritageRaw.sites as Heritage[]).forEach(site => {
    expected.set(`heritage-site:${site.id}`, site.zh);
    site.places.forEach((place, index) => expected.set(`heritage-component:${site.id}:${index + 1}`, place.label));
  });
  (historyRaw as Article[]).forEach(article => expected.set(`article:${article.key}`, article.title));
  return expected;
}

describe('full site location coverage', () => {
  it('has one sourced, named location record for every browsable destination', () => {
    const expected = expectedPlaces();
    const actual = PLACE_LOCATIONS.locations;
    expect(expected.size).toBe(528);
    expect(actual).toHaveLength(expected.size);
    expect(new Set(actual.map(location => location.id)).size).toBe(expected.size);
    expect(new Map(actual.map(location => [location.id, location.name]))).toEqual(expected);
    for (const location of actual) {
      expect(location.name.trim()).not.toBe('');
      expect(location.sources.length).toBeGreaterThan(0);
      expect(location.sources.every(source => source.url.startsWith('https://'))).toBe(true);
      expect(Boolean(location.address) || Boolean(location.mapQuery) || (Number.isFinite(location.latitude) && Number.isFinite(location.longitude))).toBe(true);
    }
  });

  it('credits UNESCO data changes and ShareAlike for every added Fujisan location', () => {
    const fujiLocations = PLACE_LOCATIONS.locations.filter(location => {
      const index = Number(location.id.split(':').at(-1));
      return location.id.startsWith('heritage-component:1418:') && index >= 4 && index <= 25;
    });
    expect(fujiLocations).toHaveLength(22);
    for (const location of fujiLocations) {
      const attribution = location.sources.find(source => source.url === 'https://creativecommons.org/licenses/by-sa/4.0/');
      expect(attribution?.label).toContain('UNESCO');
      expect(attribution?.label).toContain('繁體中文');
      expect(attribution?.label).toContain('DMS');
      expect(attribution?.label).toContain('十進位');
      expect(attribution?.label).toContain('相同方式分享');
    }
  });

  it('lists all eight Historic Monuments of Ancient Nara assets with matching map points', () => {
    const nara = (heritageRaw.sites as Heritage[]).find(site => site.id === '870')!;
    expect(nara.places.map(place => place.label)).toEqual([
      '東大寺', '興福寺', '藥師寺', '元興寺', '唐招提寺', '春日大社', '春日山原始林', '平城宮跡',
    ]);
    const locations = new Map(PLACE_LOCATIONS.locations.map(location => [location.id, location]));
    nara.places.forEach((place, index) => {
      expect(locations.get(`heritage-component:870:${index + 1}`)).toMatchObject({
        name: place.label, latitude: place.lat, longitude: place.lon,
      });
    });
  });

  it('labels Ancient Nara map points as representative locations, not UNESCO coordinates', () => {
    const naraLocations = PLACE_LOCATIONS.locations.filter(location => location.id.startsWith('heritage-component:870:'));
    expect(naraLocations).toHaveLength(8);
    expect(naraLocations.every(location => location.label === '資產代表位置（非入口）')).toBe(true);
  });

  it('identifies every mountain point as a summit representative, not a trailhead', () => {
    const mountains = PLACE_LOCATIONS.locations.filter(location => location.id.startsWith('mountain:'));
    expect(mountains).toHaveLength(100);
    expect(mountains.every(location => location.kind === 'representative' && /山頂代表點.*非登山口/.test(location.label))).toBe(true);
  });

  it('keeps known footer contamination out of address fields and uses corrected representative points', () => {
    const byId = new Map(PLACE_LOCATIONS.locations.map(location => [location.id, location]));
    const noAddress = [
      'guide:01:42', 'guide:01:43', 'guide:01:46', 'guide:23:8',
      'guide:32:6', 'guide:32:7', 'guide:32:8', 'guide:47:13', 'guide:47:14',
    ];
    for (const id of noAddress) expect(byId.get(id)?.address).toBeUndefined();
    for (const location of PLACE_LOCATIONS.locations) {
      if (location.address) expect(location.address).not.toMatch(/\[\s*MAP\s*\]|Google Maps|Opening|徒歩約\d+分/iu);
    }
    const fuji = byId.get('guide:22:11');
    const fujiArticle = byId.get('article:fuji');
    expect(fuji).toMatchObject({ latitude: fujiArticle?.latitude, longitude: fujiArticle?.longitude, kind: 'representative' });
    expect(fuji?.sources).toEqual(fujiArticle?.sources);
    expect(byId.get('heritage-component:1142:3')?.name).toBe('熊野古道伊勢路（UNESCO 範圍代表點）');
  });
});
