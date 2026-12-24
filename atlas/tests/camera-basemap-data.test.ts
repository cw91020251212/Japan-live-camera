import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PREFECTURES } from '../src/regions';
import type { Catalog } from '../src/catalog';

type XY = [number, number];
type Poly = XY[][];
type Geometry = { type: 'Polygon'; coordinates: Poly } | { type: 'MultiPolygon'; coordinates: Poly[] };
type Feature = { type: 'Feature'; properties: { code: string; anchor: XY; clearM: number; color: number }; geometry: Geometry };
const bytes = readFileSync('src/camera-land.json');
const collection: { type: 'FeatureCollection'; features: Feature[] } = JSON.parse(bytes.toString());
const features = collection.features;
const byCode = new Map(features.map(f => [f.properties.code, f]));
const polygons = (g: Geometry): Poly[] => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
const inRing = ([x, y]: XY, ring: XY[]): boolean => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const inPoly = (p: Poly, xy: XY): boolean => inRing(xy, p[0]) && !p.slice(1).some(r => inRing(xy, r));
const contains = (f: Feature, xy: XY): boolean => polygons(f.geometry).some(p => inPoly(p, xy));
const mercator = ([lon, lat]: XY): XY => [6378137 * lon * Math.PI / 180, 6378137 * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const area = (p: Poly): number => Math.abs(p[0].slice(1).reduce((sum, b, i) => {
  const a = p[0][i];
  return sum + a[0] * b[1] - b[0] * a[1];
}, 0)) / 2;
const segmentDistance = (p: XY, a: XY, b: XY): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const clearance = (p: Poly, xy: XY): number => Math.min(...p.flatMap(r => r.slice(1).map((b, i) => segmentDistance(xy, r[i], b))));
const projected = (g: Geometry): Poly[] => polygons(g).map(p => p.map(r => r.map(mercator)));
const main = (ps: Poly[]): Poly => ps.reduce((a, b) => area(a) >= area(b) ? a : b);

describe('geographic camera basemap', () => {
  it('bundles all 47 prefectures with exact API, real coordinates and a mobile gzip budget', () => {
    expect(collection.type).toBe('FeatureCollection');
    expect(features.map(f => f.properties.code)).toEqual(PREFECTURES.map(p => p.code));
    expect(gzipSync(bytes).length).toBeLessThan(200_000);
    for (const f of features) {
      expect(f.type).toBe('Feature');
      expect(Object.keys(f.properties).sort()).toEqual(['anchor', 'clearM', 'code', 'color']);
      expect(Number.isInteger(f.properties.color)).toBe(true);
      expect(f.properties.color).toBeGreaterThanOrEqual(0);
      expect(f.properties.color).toBeLessThan(6);
      expect(Number.isInteger(f.properties.clearM)).toBe(true);
      expect(f.properties.clearM).toBeGreaterThan(0);
      for (const p of polygons(f.geometry)) for (const ring of p) {
        expect(ring.length).toBeGreaterThanOrEqual(4);
        expect(ring.at(-1)).toEqual(ring[0]);
        for (const xy of ring) {
          expect(xy.length).toBe(2);
          expect(xy.every(Number.isFinite)).toBe(true);
          expect(xy[0]).toBeGreaterThanOrEqual(122);
          expect(xy[0]).toBeLessThanOrEqual(155);
          expect(xy[1]).toBeGreaterThanOrEqual(20);
          expect(xy[1]).toBeLessThanOrEqual(46);
        }
      }
    }
  });

  it('keeps source-land cameras in the coarse outline and classifies off-source pins separately', () => {
    const catalog: Catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
    const names = new Map(PREFECTURES.map(p => [p.ja, p.code]));
    const sourceByCode = new Map(PREFECTURES.map(p => [
      p.code,
      (JSON.parse(readFileSync(`public/prefecture-boundaries/${p.code}.json`, 'utf8')) as { geometry: Geometry }).geometry,
    ]));
    expect(catalog.cameras.length).toBeGreaterThan(500);
    let onSourceLand = 0;
    let outsideSourceLand = 0;
    for (const camera of catalog.cameras) {
      const code = names.get(camera.prefectureJa)!;
      const xy: XY = [camera.longitude, camera.latitude];
      const source = sourceByCode.get(code)!;
      if (polygons(source).some(poly => inPoly(poly, xy))) {
        onSourceLand++;
        expect(contains(byCode.get(code)!, xy), camera.id).toBe(true);
      } else {
        outsideSourceLand++;
      }
    }
    expect(onSourceLand).toBeGreaterThan(1000);
    expect(onSourceLand + outsideSourceLand).toBe(catalog.cameras.length);
  });

  it('retains remote island chains in geographic positions, with no inset or Amami reassignment', () => {
    const probes: Record<string, XY[]> = {
      '07': [[140.4747, 37.7608], [139.9297, 37.4948], [140.8877, 37.0505]],
      '13': [[139.39, 34.75], [139.79, 33.1], [142.209577, 27.070906], [153.98, 24.29]],
      '15': [[138.43, 38.02]], '32': [[133.30, 36.20]],
      '42': [[129.29, 34.20], [129.70, 33.75], [128.84, 32.70]],
      '46': [[130.99, 30.62], [130.53, 30.35], [129.5, 28.37], [128.97, 27.77], [128.44, 27.05]],
      '47': [[127.68, 26.21], [125.28, 24.80], [124.16, 24.34], [123.78, 24.34], [122.99, 24.46], [131.24, 25.85]],
    };
    for (const [code, points] of Object.entries(probes)) for (const xy of points) expect(contains(byCode.get(code)!, xy), `${code}: ${xy}`).toBe(true);
    expect(contains(byCode.get('47')!, [129.5, 28.37])).toBe(false);
    expect(contains(byCode.get('07')!, [139.767, 35.681])).toBe(false);
    expect(polygons(byCode.get('13')!.geometry).some(p => p[0].some(([x, y]) => x > 136.06 && x < 136.10 && y > 20.42 && y < 20.44))).toBe(true);
  });

  it('certifies anchor circles against both drawn and full mainland exterior/hole edges in EPSG:3857', () => {
    for (const f of features) {
      const full: { geometry: Geometry } = JSON.parse(readFileSync(`public/prefecture-boundaries/${f.properties.code}.json`, 'utf8'));
      const point = mercator(f.properties.anchor);
      for (const p of [main(projected(f.geometry)), main(projected(full.geometry))]) {
        expect(inPoly(p, point), f.properties.code).toBe(true);
        expect(clearance(p, point), f.properties.code).toBeGreaterThanOrEqual(f.properties.clearM + 1.9);
      }
    }
  });

  it('keeps shared drawn edge coordinates identical and adjacent fills contrasting', () => {
    const edgeOwners = new Map<string, Set<string>>();
    for (const f of features) for (const p of polygons(f.geometry)) for (const r of p) {
      for (let i = 1; i < r.length; i++) {
        const key = [JSON.stringify(r[i - 1]), JSON.stringify(r[i])].sort().join('|');
        const owners = edgeOwners.get(key) ?? new Set<string>();
        owners.add(f.properties.code);
        edgeOwners.set(key, owners);
      }
    }
    const pairs = new Set<string>();
    for (const owners of edgeOwners.values()) if (owners.size > 1) {
      const codes = [...owners].sort();
      expect(codes.length).toBe(2);
      expect(byCode.get(codes[0])!.properties.color).not.toBe(byCode.get(codes[1])!.properties.color);
      pairs.add(codes.join('/'));
    }
    expect(pairs.size).toBe(86);
  });
});
