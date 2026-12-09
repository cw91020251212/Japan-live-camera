import { readFileSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PREFECTURES } from '../src/regions';
import type { Catalog } from '../src/catalog';

type Position = [number, number];
type PolygonCoordinates = Position[][];
type Boundary = {
  type: 'Feature';
  id: string;
  properties: { code: string; nameJa: string; sourceDate: string; sourceUrl: string; license: string; credit: string };
  bbox: [number, number, number, number];
  geometry: { type: 'Polygon'; coordinates: PolygonCoordinates } | { type: 'MultiPolygon'; coordinates: PolygonCoordinates[] };
};
const directory = 'public/prefecture-boundaries';
const load = (code: string): Boundary => JSON.parse(readFileSync(`${directory}/${code}.json`, 'utf8'));
const extents: Record<string, [number, number, number, number]> = JSON.parse(readFileSync('src/live-boundary-extents.json', 'utf8'));
const polygons = (f: Boundary): PolygonCoordinates[] => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
const inRing = ([x, y]: Position, ring: Position[]): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const contains = (f: Boundary, point: Position): boolean => polygons(f).some(([outer, ...holes]) => inRing(point, outer) && !holes.some(r => inRing(point, r)));
const verticesInBox = (f: Boundary, [w, s, e, n]: number[]): boolean => polygons(f).some(p => p[0].some(([x, y]) => x >= w && x <= e && y >= s && y <= n));

describe('registered prefecture boundary data', () => {
  it('has exactly 47 independently loadable features and matching full extents', () => {
    expect(readdirSync(directory).filter(n => n.endsWith('.json')).sort()).toEqual(PREFECTURES.map(p => `${p.code}.json`));
    expect(Object.keys(extents).sort()).toEqual(PREFECTURES.map(p => p.code));
    for (const p of PREFECTURES) {
      const f = load(p.code);
      expect(f.type).toBe('Feature');
      expect(f.id).toBe(p.code);
      expect(f.properties.code).toBe(p.code);
      expect(f.properties.nameJa).toBe(p.ja);
      expect(f.properties.sourceDate).toBe('2019-01-01');
      expect(f.properties.sourceUrl).toBe('https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html');
      expect(f.properties.license).toBe('CC-BY-4.0');
      expect(f.properties.credit).toContain('国土交通省');
      expect(['Polygon', 'MultiPolygon']).toContain(f.geometry.type);
      let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
      for (const polygon of polygons(f)) {
        if (!polygon.length) throw new Error(`Empty polygon in ${p.code}`);
        for (const ring of polygon) {
          if (ring.length < 4) throw new Error(`Degenerate ring in ${p.code}`);
          const first = ring[0], last = ring[ring.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) throw new Error(`Unclosed ring in ${p.code}`);
          for (const position of ring) {
            const [lon, lat] = position;
            if (position.length !== 2 || !Number.isFinite(lon) || !Number.isFinite(lat)
                || lon < 122 || lon > 155 || lat < 20 || lat > 46) {
              throw new Error(`Not Japan lon/lat in ${p.code}: ${position}`);
            }
            w = Math.min(w, lon); s = Math.min(s, lat); e = Math.max(e, lon); n = Math.max(n, lat);
          }
        }
      }
      expect(f.bbox).toEqual([w, s, e, n]);
      expect(extents[p.code]).toEqual(f.bbox);
    }
  });

  it('keeps Fukushima geographic and contains the currently catalogued visible local cameras', () => {
    const f = load('07');
    expect(f.bbox[0]).toBeCloseTo(139.165, 2);
    expect(f.bbox[1]).toBeCloseTo(36.791, 2);
    expect(f.bbox[2]).toBeCloseTo(141.046, 2);
    expect(f.bbox[3]).toBeCloseTo(37.977, 2);
    for (const point of [[140.4747, 37.7608], [139.9297, 37.4948], [140.8877, 37.0505]] as Position[]) expect(contains(f, point)).toBe(true);
    expect(contains(f, [139.767, 35.681])).toBe(false);
    const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
    const cameras = catalog.cameras.filter(c => !c.hidden && c.prefectureJa === '福島県' && Number.isFinite(c.latitude) && Number.isFinite(c.longitude));
    expect(cameras.length).toBeGreaterThan(0);
    for (const c of cameras) expect(contains(f, [c.longitude, c.latitude]), c.id).toBe(true);
  });

  it('keeps legitimate distant Tokyo, Kagoshima and Okinawa islands without insets or misassignment', () => {
    const tokyo = load('13'), kagoshima = load('46'), okinawa = load('47');
    for (const point of [[139.39, 34.75], [139.79, 33.1], [142.209577, 27.070906], [153.98, 24.29]] as Position[]) expect(contains(tokyo, point)).toBe(true);
    expect(verticesInBox(tokyo, [136.06, 20.42, 136.10, 20.44])).toBe(true); // Okinotorishima land, not its lagoon.
    for (const point of [[130.99, 30.62], [130.53, 30.35], [129.5, 28.37], [128.97, 27.77], [128.44, 27.05]] as Position[]) expect(contains(kagoshima, point)).toBe(true);
    for (const point of [[127.68, 26.21], [125.28, 24.80], [124.16, 24.34], [123.78, 24.34], [122.99, 24.46], [131.24, 25.85]] as Position[]) expect(contains(okinawa, point)).toBe(true);
    expect(contains(okinawa, [129.5, 28.37])).toBe(false);
    expect(tokyo.bbox[1]).toBeLessThan(20.43);
    expect(tokyo.bbox[2]).toBeGreaterThan(153.98);
    expect(kagoshima.bbox[1]).toBeLessThan(27.03);
    expect(okinawa.bbox[0]).toBeLessThan(122.94);
  });

  it('keeps every source component and budgets for full island geometry rather than dropping it', () => {
    let components = 0, underBudget = 0;
    for (const p of PREFECTURES) {
      components += polygons(load(p.code)).length;
      const size = statSync(`${directory}/${p.code}.json`).size;
      if (size <= 100_000) underBudget++;
      expect(size).toBeLessThan(650_000);
    }
    expect(components).toBe(30_970);
    expect(underBudget).toBeGreaterThanOrEqual(24);
    expect(statSync(`${directory}/07.json`).size).toBeLessThan(100_000);
    expect(statSync('src/live-boundary-extents.json').size).toBeLessThan(3000);
  });
});
