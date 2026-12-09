import { describe, expect, it, vi } from "vitest";
import { interiorAtlasLabels, prepareAtlasLabels, type AtlasLabelBox } from "../src/atlas-labels";
import { MAP_FRAME, PREF_GEOMETRY } from "../src/prefecture-geometry";
import { PREFECTURES } from "../src/regions";

vi.mock("../src/prefecture-geometry", async importOriginal => {
  const actual = await importOriginal<typeof import("../src/prefecture-geometry")>();
  const fixture = (d: string, center: [number, number]) => ({ d, center, color: 0,
    bounds: [0, 0, 2000, 2000] as [number, number, number, number] });
  return { ...actual, PREF_GEOMETRY: { ...actual.PREF_GEOMETRY,
    // All corners and center of a 34 x 22.75 label fit, but a narrow
    // coastal inlet reaches into the middle of its top edge.
    concave: fixture("M1000,1000L1048,1000L1048,1048L1052,1048L1052,1000L1100,1000L1100,1100L1000,1100Z", [1050, 1050]),
    hole: fixture("M1200,1200L1300,1200L1300,1300L1200,1300ZM1248,1238L1248,1242L1252,1242L1252,1238Z", [1250, 1250]),
    host: fixture("M1400,1400L1500,1400L1500,1500L1400,1500Z", [1450, 1450]),
    foreign: fixture("M1449,1440L1451,1440L1451,1442L1449,1442Z", [1450, 1441]),
    islands: fixture("M1600,1600L1620,1600L1620,1660L1600,1660ZM1640,1600L1660,1600L1660,1660L1640,1660Z", [1618, 1630]),
    square: fixture("M1800,1800L1900,1800L1900,1900L1800,1900Z", [1850, 1850]),
    unsupported: fixture("M1950,1950Q1960,1940,1970,1950Z", [1960, 1950]),
  } };
});

type Point = [number, number];
type View = { x: number; y: number; width: number; height: number; scale: number };
const national = PREFECTURES.map(p => ({ code: p.code, name: p.zh }));
const fullView = { x: 0, y: 0, width: MAP_FRAME.width, height: MAP_FRAME.height };
const fixtureView = { x: 990, y: 990, width: 1010, height: 1010, scale: 1 };

// Independent test oracle: explicit edge/edge orientation tests, rather than
// production's segment/rectangle interval clipping. Never just sample corners.
function parse(d: string): Point[][] {
  return [...d.matchAll(/M([^M]+?)Z/g)].map(match => {
    const numbers = match[1].match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    return Array.from({ length: numbers.length / 2 }, (_, i) => [numbers[i * 2], numbers[i * 2 + 1]] as Point);
  });
}
function inside([x, y]: Point, ring: Point[]): boolean {
  let winding = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const side = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]);
    if (a[1] <= y && b[1] > y && side > 0) winding++;
    if (a[1] > y && b[1] <= y && side < 0) winding--;
  }
  return winding !== 0;
}
const orientation = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
function edgesMeet(a: Point, b: Point, c: Point, d: Point): boolean {
  const on = (p: Point, q: Point, r: Point) => orientation(p, q, r) === 0
    && r[0] >= Math.min(p[0], q[0]) && r[0] <= Math.max(p[0], q[0])
    && r[1] >= Math.min(p[1], q[1]) && r[1] <= Math.max(p[1], q[1]);
  return (orientation(a, b, c) * orientation(a, b, d) < 0
    && orientation(c, d, a) * orientation(c, d, b) < 0)
    || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b);
}
function corners(box: AtlasLabelBox): Point[] {
  return [[box.x - box.width / 2, box.y - box.height / 2],
    [box.x + box.width / 2, box.y - box.height / 2],
    [box.x + box.width / 2, box.y + box.height / 2],
    [box.x - box.width / 2, box.y + box.height / 2]];
}
function boundaryHits(box: AtlasLabelBox, ring: Point[]): boolean {
  const rect = corners(box);
  const contains = (p: Point) => p[0] >= rect[0][0] && p[0] <= rect[2][0]
    && p[1] >= rect[0][1] && p[1] <= rect[2][1];
  return ring.some((p, i) => contains(p) || rect.some((q, j) =>
    edgesMeet(p, ring[(i + 1) % ring.length], q, rect[(j + 1) % 4])));
}
const actualRings = new Map(PREFECTURES.map(p => [p.code, parse(PREF_GEOMETRY[p.code].d)]));
function verify(boxes: AtlasLabelBox[], view: View, font: number): void {
  for (const [index, box] of boxes.entries()) {
    const name = national.find(p => p.code === box.code)!.name;
    expect([box.x, box.y]).toEqual(PREF_GEOMETRY[box.code].center);
    expect(box.width * view.scale).toBeCloseTo(Array.from(name).length * font + 4, 10);
    expect(box.height * view.scale).toBeCloseTo(font * 1.25 + 4, 10);
    expect(Object.keys(box).sort()).toEqual(["code", "height", "width", "x", "y"]);
    for (const [x, y] of corners(box)) {
      expect(x).toBeGreaterThan(view.x);
      expect(x).toBeLessThan(view.x + view.width);
      expect(y).toBeGreaterThan(view.y);
      expect(y).toBeLessThan(view.y + view.height);
    }
    const owner = actualRings.get(box.code)!.find(ring => inside([box.x, box.y], ring))!;
    expect(owner, box.code).toBeDefined();
    expect(boundaryHits(box, owner), `${box.code}: concave shore or border`).toBe(false);
    for (const corner of corners(box)) expect(inside(corner, owner), box.code).toBe(true);
    for (const [code, rings] of actualRings) if (code !== box.code) {
      for (const ring of rings) {
        expect(boundaryHits(box, ring) || inside([box.x, box.y], ring), `${box.code} bleeds into ${code}`).toBe(false);
      }
    }
    for (const other of boxes.slice(index + 1)) {
      expect(Math.abs(box.x - other.x) > (box.width + other.width) / 2
        || Math.abs(box.y - other.y) > (box.height + other.height) / 2,
      `${box.code}/${other.code}: padded text collision`).toBe(true);
    }
  }
}

const preparedLayout: typeof interiorAtlasLabels = (candidates, view, font) => prepareAtlasLabels(candidates, font)(view);
describe.each([["reference", interiorAtlasLabels], ["prepared", preparedLayout]] as const)("%s atlas labels", (_name, layout) => {
  const interiorAtlasLabels = layout;
  it.each([15, 17, 19, 20])("reveals every real prefecture at adequate scale with fixed %ipx text", font => {
    const view = { ...fullView, scale: 16 };
    const boxes = interiorAtlasLabels(national, view, font);
    expect(boxes.map(b => b.code)).toEqual(national.map(p => p.code));
    verify(boxes, view, font);
    for (const code of ["13", "37", "47"]) expect(boxes.some(b => b.code === code)).toBe(true);
    // A realistic 360 x 480 CSS-pixel local viewport around each canonical
    // center must also display its name, not merely an enormous full-map view.
    for (const p of national) {
      const [x, y] = PREF_GEOMETRY[p.code].center;
      const local = { x: x - 360 / 32, y: y - 480 / 32, width: 360 / 16, height: 480 / 16, scale: 16 };
      const labels = interiorAtlasLabels(national, local, font);
      expect(labels.some(b => b.code === p.code), p.code).toBe(true);
      verify(labels, local, font);
    }
  });

  it.each([15, 17, 20])("keeps the country overview sparse, never forcing %ipx labels into ocean", font => {
    for (const scale of [0.45, 0.51, 0.6, 1]) {
      const view = { ...fullView, scale };
      const boxes = interiorAtlasLabels(national, view, font);
      expect(boxes.length).toBeLessThanOrEqual(3);
      expect(boxes.some(b => ["13", "37", "47"].includes(b.code))).toBe(false);
      verify(boxes, view, font);
    }
  });

  it("does not invent an overview Hokkaido fallback at mobile scale 0.51", () => {
    expect(interiorAtlasLabels([{ code: "01", name: "北海道" }], { ...fullView, scale: 0.51 }, 15)).toEqual([]);
  });

  it.each([
    ["沖繩", 15, 9.34, 9.35], ["沖繩", 19, 11.49, 11.5],
    ["沖繩縣", 15, 12.04, 12.05], ["沖繩縣", 19, 14.93, 14.95],
  ] as const)("reveals %s at %ipx only after its actual interior-fit threshold", (name, font, below, above) => {
    const input = [{ code: "47", name }];
    const [x, y] = PREF_GEOMETRY["47"].center;
    // Hold a small world window fixed, but ensure both scales have ample
    // viewport room: this isolates polygon fit, not viewport clipping.
    const window = { x: x - 15, y: y - 15, width: 30, height: 30 };
    expect(interiorAtlasLabels(input, { ...window, scale: below }, font)).toEqual([]);
    const labels = interiorAtlasLabels(input, { ...window, scale: above }, font);
    expect(labels).toHaveLength(1);
    expect([labels[0].x, labels[0].y]).toEqual([x, y]);
    expect(boundaryHits(labels[0], actualRings.get("47")!.find(ring => inside([x, y], ring))!)).toBe(false);
  });

  it("progressively reveals names in fixed world windows without moving anchors", () => {
    for (const window of [fullView, { x: 380, y: 380, width: 100, height: 110 },
      { x: 210, y: 440, width: 120, height: 105 }, { x: 490, y: 570, width: 150, height: 110 }]) {
      let previous: AtlasLabelBox[] = [];
      for (const scale of [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32]) {
        const view = { ...window, scale };
        const boxes = interiorAtlasLabels(national, view, 17);
        for (const old of previous) {
          const current = boxes.find(b => b.code === old.code);
          expect(current, `${old.code} disappeared at ${scale}`).toBeDefined();
          expect([current!.x, current!.y]).toEqual([old.x, old.y]);
          expect(current!.width).toBeLessThan(old.width);
        }
        verify(boxes, view, 17);
        previous = boxes;
      }
      expect(previous.length).toBeGreaterThan(0);
    }
    expect(interiorAtlasLabels(national, { ...fullView, scale: 4 }, 20).length).toBeLessThan(47);
  });

  it("is deterministic, input-order independent, immutable, and deduplicates codes", () => {
    const inputs = Object.freeze(national.map(p => Object.freeze({ ...p })));
    const view = Object.freeze({ ...fullView, scale: 8 });
    const before = structuredClone(inputs);
    const expected = interiorAtlasLabels(inputs, view, 17);
    expect(interiorAtlasLabels(inputs, view, 17)).toEqual(expected);
    expect(interiorAtlasLabels([...inputs].reverse(), view, 17)).toEqual(expected);
    expect(interiorAtlasLabels([...inputs, ...inputs], view, 17)).toEqual(expected);
    expect(inputs).toEqual(before);
  });

  it("rejects concave inlets even when all four corners and the anchor are land", () => {
    const box = { code: "concave", x: 1050, y: 1050, width: 34, height: 22.75 };
    const polygon = parse(PREF_GEOMETRY.concave.d)[0];
    expect(corners(box).every(p => inside(p, polygon))).toBe(true);
    expect(inside([box.x, box.y], polygon)).toBe(true);
    expect(boundaryHits(box, polygon)).toBe(true);
    expect(interiorAtlasLabels([{ code: "concave", name: "海岸" }], fixtureView, 15)).toEqual([]);
    expect(interiorAtlasLabels([{ code: "concave", name: "海岸" }], { ...fixtureView, scale: 8 }, 15)).toHaveLength(1);
  });

  it("never bridges disconnected components or switches anchor to an onscreen island", () => {
    const input = [{ code: "islands", name: "島嶼" }];
    expect(interiorAtlasLabels(input, fixtureView, 15)).toEqual([]);
    expect(interiorAtlasLabels(input, { ...fixtureView, scale: 16 }, 15)).toHaveLength(1);
    expect(interiorAtlasLabels(input, { x: 1640, y: 1600, width: 20, height: 60, scale: 64 }, 15)).toEqual([]);
  });

  it("protects enclosed holes and foreign prefectures, including noncandidate polygons", () => {
    for (const code of ["hole", "host"]) {
      expect(interiorAtlasLabels([{ code, name: "県名" }], fixtureView, 15)).toEqual([]);
      expect(interiorAtlasLabels([{ code, name: "県名" }], { ...fixtureView, scale: 8 }, 15)).toHaveLength(1);
    }
  });

  it("includes halo padding and rejects border contact rather than clipping or shrinking", () => {
    const input = [{ code: "square", name: "四文字名" }];
    // Text alone fits; the 2px per-side halo touches both polygon sides.
    expect(interiorAtlasLabels(input, { ...fixtureView, scale: 0.84 }, 20)).toEqual([]);
    const boxes = interiorAtlasLabels(input, { ...fixtureView, scale: 0.85 }, 20);
    expect(boxes).toHaveLength(1);
    expect(boxes[0].width * 0.85).toBeCloseTo(84);
    const box = boxes[0];
    const exact = { x: box.x - box.width / 2, y: box.y - box.height / 2,
      width: box.width, height: box.height, scale: 0.85 };
    expect(interiorAtlasLabels(input, exact, 20)).toEqual([]);
    expect(interiorAtlasLabels(input, { ...exact, x: exact.x - 0.001, y: exact.y - 0.001,
      width: exact.width + 0.002, height: exact.height + 0.002 }, 20)).toHaveLength(1);
    expect(interiorAtlasLabels(input, { ...exact, x: 1850 }, 20)).toEqual([]);
  });

  it("uses Unicode codepoints, full names, and unchanged CSS dimensions across zoom", () => {
    const input = [{ code: "square", name: "𠮷野県" }];
    for (const font of [15, 17, 20]) for (const scale of [2, 4, 16]) {
      const [box] = interiorAtlasLabels(input, { ...fixtureView, scale }, font);
      expect(box.width * scale).toBeCloseTo(3 * font + 4);
      expect(box.height * scale).toBeCloseTo(font * 1.25 + 4);
      expect([box.x, box.y]).toEqual([1850, 1850]);
    }
  });

  it("hides impossible, unknown, blank and unsupported names/paths without fallback", () => {
    expect(interiorAtlasLabels([], { ...fullView, scale: 1 }, 17)).toEqual([]);
    expect(interiorAtlasLabels([{ code: "unknown", name: "県" }, { code: "01", name: " " },
      { code: "unsupported", name: "県" }], fixtureView, 17)).toEqual([]);
    expect(interiorAtlasLabels([{ code: "01", name: "長".repeat(1000) }], { ...fullView, scale: 1 }, 17)).toEqual([]);
  });

  it("rejects invalid world windows, scales and font budgets", () => {
    for (const field of ["x", "y", "width", "height", "scale"] as const) {
      for (const invalid of [NaN, Infinity, -Infinity]) {
        expect(() => interiorAtlasLabels(national, { ...fullView, scale: 1, [field]: invalid }, 17)).toThrow(RangeError);
      }
    }
    for (const field of ["width", "height", "scale"] as const) for (const invalid of [0, -1]) {
      expect(() => interiorAtlasLabels(national, { ...fullView, scale: 1, [field]: invalid }, 17)).toThrow(RangeError);
    }
    for (const font of [0, -1, NaN, Infinity]) {
      expect(() => interiorAtlasLabels(national, { ...fullView, scale: 1 }, font)).toThrow(RangeError);
    }
  });
});

describe("prepared frame layout parity", () => {
  it.each([15, 17, 19])("matches every real prefecture just below/above its %ipx fit threshold", font => {
    const all = prepareAtlasLabels(national, font);
    for (const candidate of national) {
      const input = [candidate];
      const prepared = prepareAtlasLabels(input, font);
      let below = 0.1, above = 64;
      // Test-only binary search of the pure reference, never production setup.
      for (let i = 0; i < 35; i++) {
        const scale = (below + above) / 2;
        if (interiorAtlasLabels(input, { ...fullView, scale }, font).length) above = scale;
        else below = scale;
      }
      for (const scale of [below * (1 - 1e-8), above * (1 + 1e-8)]) {
        const view = { ...fullView, scale };
        const expected = interiorAtlasLabels(input, view, font);
        expect(prepared(view), `${candidate.code}/${font}/${scale}`).toEqual(expected);
        expect(all(view)).toEqual(interiorAtlasLabels(national, view, font));
        verify(prepared(view), view, font);
      }
      // The reference's last known unsafe bound MUST NOT reveal prematurely.
      expect(prepared({ ...fullView, scale: below }), `${candidate.code}: rounded-down threshold`).toEqual([]);
    }
  });

  it("keeps exact EPS-padded polygon contact hidden and only errs conservatively near contact", () => {
    const input = [{ code: "square", name: "四文字名" }];
    const prepared = prepareAtlasLabels(input, 20);
    const contactScale = 42 / (50 - 1e-7);
    for (const scale of [contactScale * (1 - 1e-10), contactScale, contactScale * (1 + 1e-10)]) {
      const view = { ...fixtureView, scale };
      const actual = prepared(view);
      const expected = interiorAtlasLabels(input, view, 20);
      if (actual.length) expect(actual).toEqual(expected);
      if (scale > contactScale) expect(actual).toHaveLength(1);
      else expect(actual).toEqual([]);
    }
  });

  it("matches panning, pinching, county filtering, full names and collision ordering", () => {
    let seed = 47;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
    for (const font of [15, 17, 19]) {
      for (const candidates of [national, national.filter((_, i) => i % 3 === 0),
        national.map(p => ({ ...p, name: p.name + "縣" })), [...national].reverse()]) {
        const prepared = prepareAtlasLabels(candidates, font);
        for (let i = 0; i < 30; i++) {
          const scale = 0.4 + random() * 24;
          const view = { x: random() * 680 - 80, y: random() * 700 - 80,
            width: (320 + random() * 700) / scale, height: (420 + random() * 700) / scale, scale };
          expect(prepared(view)).toEqual(interiorAtlasLabels(candidates, view, font));
        }
      }
    }
  });

  it("snapshots names/font, returns fresh boxes, and reads no geometry during frames or warm preparation", () => {
    const input = national.map(p => ({ ...p }));
    const prepared = prepareAtlasLabels(input, 17);
    const view = { ...fullView, scale: 16 };
    const expected = prepared(view);
    input[0].name = "mutated name";
    const descriptors = Object.getOwnPropertyDescriptors(PREF_GEOMETRY);
    try {
      // Throwing getters catch any geometry access, not just a timed benchmark.
      for (const code of Object.keys(PREF_GEOMETRY)) Object.defineProperty(PREF_GEOMETRY, code, {
        configurable: true, enumerable: true, get() { throw new Error("Geometry accessed on warm path"); },
      });
      for (let i = 0; i < 100; i++) {
        expect(prepared({ ...view, x: i / 100 })).toEqual(expected);
      }
      expect(prepareAtlasLabels(national, 17)(view)).toEqual(expected);
      const mutated = prepared(view);
      mutated[0].x = -100;
      mutated.pop();
      expect(prepared(view)).toEqual(expected);
    } finally {
      Object.defineProperties(PREF_GEOMETRY, descriptors);
    }
  });

  it("rejects an overflowing view endpoint and font budget at the correct API boundary", () => {
    for (const font of [0, -1, NaN, Infinity, -Infinity]) expect(() => prepareAtlasLabels(national, font)).toThrow(RangeError);
    const prepared = prepareAtlasLabels(national, 17);
    for (const view of [{ ...fullView, scale: 1, x: Number.MAX_VALUE, width: Number.MAX_VALUE },
      { ...fullView, scale: 1, y: Number.MAX_VALUE, height: Number.MAX_VALUE }]) {
      expect(() => prepared(view)).toThrow(RangeError);
      expect(() => interiorAtlasLabels(national, view, 17)).toThrow(RangeError);
    }
    expect(prepareAtlasLabels(national, Number.MAX_VALUE)({ ...fullView, scale: 1 })).toEqual([]);
  });
});
