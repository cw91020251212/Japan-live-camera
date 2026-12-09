import { PREF_GEOMETRY } from "./prefecture-geometry";

export type AtlasLabelBox = {
  code: string;
  /** Center anchor and padded dimensions, all in world coordinates. */
  x: number;
  y: number;
  width: number;
  height: number;
};

type Point = { x: number; y: number };
type Rect = { left: number; top: number; right: number; bottom: number };
type Ring = { points: Point[]; bounds: Rect };
const EPS = 1e-7; // World-coordinate safety margin; boundary contact is not a fit.
const HALO = 2; // CSS pixels on EACH side, included in returned dimensions.
const paths = new Map<string, readonly Ring[]>();

/** Parse only the geometry dataset's absolute, explicitly closed M/L/Z paths. */
function rings(d: string): readonly Ring[] {
  const cached = paths.get(d);
  if (cached) return cached;
  const tokenPattern = /[MLZ]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g;
  if (d.replace(tokenPattern, "").replace(/[\s,]/g, "")) return [];
  const tokens = d.match(tokenPattern) ?? [];
  const result: Ring[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (tokens[i++] !== "M") return [];
    const points: Point[] = [];
    while (true) {
      const x = Number(tokens[i++]), y = Number(tokens[i++]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
      points.push({ x, y });
      const command = tokens[i++];
      if (command === "Z") break;
      if (command !== "L") return [];
    }
    if (points.length < 3) return [];
    result.push({ points, bounds: {
      left: Math.min(...points.map(p => p.x)), top: Math.min(...points.map(p => p.y)),
      right: Math.max(...points.map(p => p.x)), bottom: Math.max(...points.map(p => p.y)),
    } });
  }
  paths.set(d, result);
  return result;
}

function inside(p: Point, ring: Ring): boolean {
  let result = false;
  const points = ring.points;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if ((a.y > p.y) !== (b.y > p.y)
      && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) result = !result;
  }
  return result;
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}

/** Closed segment/closed rectangle intersection via interval clipping. */
function segmentHits(a: Point, b: Point, rect: Rect): boolean {
  let lo = 0, hi = 1;
  for (const [origin, delta, min, max] of [
    [a.x, b.x - a.x, rect.left, rect.right],
    [a.y, b.y - a.y, rect.top, rect.bottom],
  ]) {
    if (delta === 0) {
      if (origin < min || origin > max) return false;
    } else {
      const t1 = (min - origin) / delta, t2 = (max - origin) / delta;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
      if (lo > hi) return false;
    }
  }
  return true;
}

function boundaryHits(rect: Rect, ring: Ring): boolean {
  if (!intersects(rect, ring.bounds)) return false;
  return ring.points.some((p, i) => segmentHits(p, ring.points[(i + 1) % ring.points.length], rect));
}

function overlapsRing(rect: Rect, center: Point, ring: Ring): boolean {
  // Boundary intersection also detects an island/hole entirely inside the box;
  // center containment detects a polygon entirely enclosing the box.
  return intersects(rect, ring.bounds) && (boundaryHits(rect, ring) || inside(center, ring));
}

/**
 * Horizontal labels only; no leaders, displacement, rotation, shrink-to-fit or
 * viewport clamping. A hidden name is preferable to a geographically false one.
 * `view` is a top-left world rectangle; `scale` is CSS pixels per world unit.
 * `font` stays at the renderer's chosen CSS size (e.g. 15 / 17 / 20) as zoom changes.
 * Returned width/height include a 2px halo allowance on each edge. Render names
 * verbatim in a font with glyph advance <= 1em, normal letter spacing, centered
 * alignment and a line box <= 1.25em; supply a larger font budget otherwise.
 *
 * A center-inside test plus NO polygon boundary intersecting the complete box
 * proves containment, unlike corner sampling on concave coasts. Separate rings
 * cannot jointly support a label. Other prefectures (even absent candidates)
 * are checked too. Nested rings conservatively count as exclusions, so holes
 * cannot be labeled over regardless of SVG winding. Unsupported paths fail closed.
 *
 * Canonical anchors never change with scale, name, font, viewport or input order.
 * With a fixed world window/font, shrinking boxes reveal names monotonically.
 * Readable zoom thresholds are geometric, not arbitrary code-specific cutoffs.
 * At deep zoom an offscreen canonical anchor intentionally has no island fallback.
 */
export function interiorAtlasLabels(
  candidates: readonly { code: string; name: string }[],
  view: { x: number; y: number; width: number; height: number; scale: number },
  font: number,
): AtlasLabelBox[] {
  if (![view.x, view.y, view.width, view.height, view.scale, font].every(Number.isFinite)
    || view.width <= 0 || view.height <= 0 || view.scale <= 0 || font <= 0
    || !Number.isFinite(view.x + view.width) || !Number.isFinite(view.y + view.height)) {
    throw new RangeError("View coordinates must be finite; dimensions, scale and font must be positive");
  }
  const geometry = Object.entries(PREF_GEOMETRY).map(([code, shape]) => ({ code, shape, rings: rings(shape.d) }));
  const byCode = new Map(geometry.map(item => [item.code, item]));
  const labels: AtlasLabelBox[] = [];
  // Deterministic code order, including a deterministic choice for duplicate codes.
  const ordered = [...candidates].sort((a, b) => a.code < b.code ? -1 : a.code > b.code ? 1
    : a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const seen = new Set<string>();
  for (const candidate of ordered) {
    if (seen.has(candidate.code)) continue;
    seen.add(candidate.code);
    const item = byCode.get(candidate.code);
    if (!item || !candidate.name.trim()) continue;
    const [x, y] = item.shape.center;
    const width = (Array.from(candidate.name).length * font + HALO * 2) / view.scale;
    const height = (font * 1.25 + HALO * 2) / view.scale;
    if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) continue;
    const rect = { left: x - width / 2 - EPS, right: x + width / 2 + EPS,
      top: y - height / 2 - EPS, bottom: y + height / 2 + EPS };
    if (rect.left < view.x || rect.top < view.y || rect.right > view.x + view.width
      || rect.bottom > view.y + view.height) continue;
    const center = { x, y };
    const owner = item.rings.find(ring => inside(center, ring));
    if (!owner || boundaryHits(rect, owner)) continue;
    if (geometry.some(other => other.rings.some(ring => ring !== owner && overlapsRing(rect, center, ring)))) continue;
    if (labels.some(label => intersects(rect, {
      left: label.x - label.width / 2, right: label.x + label.width / 2,
      top: label.y - label.height / 2, bottom: label.y + label.height / 2,
    }))) continue;
    labels.push({ code: candidate.code, x, y, width, height });
  }
  return labels;
}

export type AtlasLabelView = { x: number; y: number; width: number; height: number; scale: number };
type Candidate = { code: string; name: string };
type GeometryItem = { code: string; x: number; y: number; rings: readonly Ring[] };
type AnchorClearance = { item: GeometryItem; owner: Ring; exclusions: readonly Ring[];
  thresholds: Map<string, number> };
let preparedGeometry: readonly GeometryItem[] | undefined;
const anchorClearances = new Map<string, AnchorClearance | null>();

function geometryForPreparation(): readonly GeometryItem[] {
  return preparedGeometry ??= Object.entries(PREF_GEOMETRY).map(([code, shape]) => ({
    code, x: shape.center[0], y: shape.center[1], rings: rings(shape.d),
  }));
}

function anchorClearance(code: string): AnchorClearance | null {
  if (anchorClearances.has(code)) return anchorClearances.get(code)!;
  const geometry = geometryForPreparation();
  const item = geometry.find(item => item.code === code);
  const center = item && { x: item.x, y: item.y };
  const owner = center && item!.rings.find(ring => inside(center, ring));
  let result: AnchorClearance | null = null;
  if (item && center && owner && [item.x, item.y].every(Number.isFinite)) {
    const exclusions = geometry.flatMap(other => other.rings.filter(ring => ring !== owner));
    // A second ring containing the anchor is a permanent exclusion, even if
    // winding would render it as a hole. No finite zoom can repair that anchor.
    if (!exclusions.some(ring => inside(center, ring))) {
      result = { item, owner, exclusions, thresholds: new Map() };
    }
  }
  anchorClearances.set(code, result);
  return result;
}

/**
 * Smallest reciprocal scale at which an expanding padded rectangle touches a
 * segment. Along the segment, max((|dx|-EPS)/halfWidth,
 * (|dy|-EPS)/halfHeight, 0) is convex piecewise linear. Its minimum occurs at
 * an endpoint or an intersection of two of its four signed affine pieces.
 * This is an analytic edge pass, NOT iterative trial layouts/binary search.
 */
function segmentClearance(a: Point, b: Point, center: Point, halfWidth: number, halfHeight: number): number {
  const x = a.x - center.x, y = a.y - center.y;
  const dx = b.x - a.x, dy = b.y - a.y;
  const origins = [(x - EPS) / halfWidth, (-x - EPS) / halfWidth,
    (y - EPS) / halfHeight, (-y - EPS) / halfHeight];
  const slopes = [dx / halfWidth, -dx / halfWidth, dy / halfHeight, -dy / halfHeight];
  const value = (t: number) => Math.max(0, origins[0] + slopes[0] * t,
    origins[1] + slopes[1] * t, origins[2] + slopes[2] * t, origins[3] + slopes[3] * t);
  let minimum = Math.min(value(0), value(1));
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const denominator = slopes[i] - slopes[j];
    if (denominator === 0) continue;
    const t = (origins[j] - origins[i]) / denominator;
    if (t > 0 && t < 1) minimum = Math.min(minimum, value(t));
  }
  return minimum;
}

function fitThreshold(anchor: AnchorClearance, halfWidth: number, halfHeight: number): number {
  const key = `${halfWidth}/${halfHeight}`;
  const cached = anchor.thresholds.get(key);
  if (cached !== undefined) return cached;
  const center = { x: anchor.item.x, y: anchor.item.y };
  let clearance = Infinity;
  let coordinateMagnitude = Math.max(1, Math.abs(center.x), Math.abs(center.y));
  for (const ring of [anchor.owner, ...anchor.exclusions]) {
    const bounds = ring.bounds;
    const lowerBound = Math.max(0,
      (Math.max(bounds.left - center.x, center.x - bounds.right) - EPS) / halfWidth,
      (Math.max(bounds.top - center.y, center.y - bounds.bottom) - EPS) / halfHeight);
    if (lowerBound > clearance) continue;
    for (let i = 0; i < ring.points.length; i++) {
      const a = ring.points[i], b = ring.points[(i + 1) % ring.points.length];
      coordinateMagnitude = Math.max(coordinateMagnitude, Math.abs(a.x), Math.abs(a.y));
      clearance = Math.min(clearance, segmentClearance(a, b, center, halfWidth, halfHeight));
    }
  }
  // Subtract a rounding allowance in reciprocal-scale space: never round a
  // safe scale DOWN. Near numerically ambiguous contact we deliberately hide.
  const guard = 128 * Number.EPSILON * coordinateMagnitude / Math.min(halfWidth, halfHeight);
  const safeClearance = clearance - guard;
  const threshold = safeClearance > 0 && Number.isFinite(safeClearance) ? 1 / safeClearance : Infinity;
  // Bound arbitrary custom-name/font cache growth; the three renderer budgets
  // remain warm. Previously returned closures retain their immutable records.
  if (anchor.thresholds.size >= 8) anchor.thresholds.delete(anchor.thresholds.keys().next().value!);
  anchor.thresholds.set(key, threshold);
  return threshold;
}

/**
 * Prepare once per candidate/font budget (renderer uses 15 / 17 / 19 CSS px).
 * Geometry and fixed-anchor exclusions are cached; each new budget needs only
 * one analytic segment-clearance pass, never hundreds of trial geometry layouts.
 * The returned function performs NO polygon parsing, containment or edge scans:
 * only scale thresholds, viewport clipping and deterministic padded collisions.
 * Names are snapshotted, Unicode codepoint widths/halo/anchors match the pure
 * reference. Contact is hidden, with a tiny conservative floating-point guard.
 * Reprepare on a font/name change, not on pan, pinch, resize or animation ticks.
 */
export function prepareAtlasLabels(
  candidates: readonly Candidate[], font: number,
): (view: AtlasLabelView) => AtlasLabelBox[] {
  if (!Number.isFinite(font) || font <= 0) throw new RangeError("Font must be finite and positive");
  const ordered = [...candidates].sort((a, b) => a.code < b.code ? -1 : a.code > b.code ? 1
    : a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  const seen = new Set<string>();
  const prepared: { code: string; x: number; y: number; cssWidth: number; cssHeight: number; threshold: number }[] = [];
  for (const candidate of ordered) {
    if (seen.has(candidate.code)) continue;
    seen.add(candidate.code);
    if (!candidate.name.trim()) continue;
    const cssWidth = Array.from(candidate.name).length * font + HALO * 2;
    const cssHeight = font * 1.25 + HALO * 2;
    if (![cssWidth, cssHeight].every(Number.isFinite)) continue;
    const anchor = anchorClearance(candidate.code);
    if (!anchor) continue;
    prepared.push({ code: candidate.code, x: anchor.item.x, y: anchor.item.y,
      cssWidth, cssHeight, threshold: fitThreshold(anchor, cssWidth / 2, cssHeight / 2) });
  }
  return view => {
    if (![view.x, view.y, view.width, view.height, view.scale].every(Number.isFinite)
      || view.width <= 0 || view.height <= 0 || view.scale <= 0
      || !Number.isFinite(view.x + view.width) || !Number.isFinite(view.y + view.height)) {
      throw new RangeError("View coordinates must be finite; dimensions and scale must be positive");
    }
    const labels: AtlasLabelBox[] = [];
    for (const item of prepared) {
      if (view.scale <= item.threshold) continue;
      const width = item.cssWidth / view.scale, height = item.cssHeight / view.scale;
      if (![width, height].every(Number.isFinite) || width <= 0 || height <= 0) continue;
      const rect = { left: item.x - width / 2 - EPS, right: item.x + width / 2 + EPS,
        top: item.y - height / 2 - EPS, bottom: item.y + height / 2 + EPS };
      if (rect.left < view.x || rect.top < view.y || rect.right > view.x + view.width
        || rect.bottom > view.y + view.height) continue;
      if (labels.some(label => intersects(rect, {
        left: label.x - label.width / 2, right: label.x + label.width / 2,
        top: label.y - label.height / 2, bottom: label.y + label.height / 2,
      }))) continue;
      labels.push({ code: item.code, x: item.x, y: item.y, width, height });
    }
    return labels;
  };
}
