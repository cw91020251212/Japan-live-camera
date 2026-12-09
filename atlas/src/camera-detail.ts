import type { Map as LeafletMap, LatLngBounds } from 'leaflet';
import type { Feature, Polygon, MultiPolygon } from 'geojson';
import index from './camera-detail-index.json';
import { fetchLiveBoundary } from './live-boundary';

const coverage: Record<string, number[][]> = index;
const minZoom = 10;
const limit = 4;
type Paint = (code: string, geometry: Feature<Polygon | MultiPolygon> | null) => void;

/** Intersection against land cells, not whole-prefecture bboxes: e.g. Tokyo's
 * outlying islands do not make the entire western Pacific 'Tokyo'. */
export function cameraDetailCodes(bounds: LatLngBounds, selected?: string): string[] {
  const west = Math.floor(bounds.getWest() * 4), east = Math.floor(bounds.getEast() * 4);
  const south = Math.floor(bounds.getSouth() * 4), north = Math.floor(bounds.getNorth() * 4);
  const center = bounds.getCenter(), cx = center.lng * 4 - .5, cy = center.lat * 4 - .5;
  const candidates: [string, number][] = [];
  for (const [code, rows] of Object.entries(coverage)) {
    if (code === selected) continue; // Its higher-contrast outline is managed separately.
    let score = Infinity;
    for (const [y, left, right] of rows) {
      if (y < south || y > north || left > east || right < west) continue;
      score = Math.min(score, (cy - y) ** 2 + Math.max(left - cx, cx - right, 0) ** 2);
    }
    if (score !== Infinity) candidates.push([code, score]);
  }
  return candidates.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([code]) => code);
}

/** Keep the national mosaic at rest. Refine only visible land in close-ups.
 * The browser may cache these same-origin assets; no background preload of Japan. */
export function watchCameraDetail(map: LeafletMap, selected: string | undefined, paint: Paint): () => void {
  const applied = new Set<string>(), pending = new Map<string, AbortController>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active = true;
  function update() {
    const wanted = new Set(map.getZoom() >= minZoom ? cameraDetailCodes(map.getBounds(), selected) : []);
    for (const [code, request] of pending) if (!wanted.has(code)) {
      request.abort(); pending.delete(code);
    }
    for (const code of applied) if (!wanted.has(code)) {
      paint(code, null); applied.delete(code);
    }
    for (const code of wanted) {
      if (applied.has(code) || pending.has(code)) continue;
      const request = new AbortController();
      pending.set(code, request);
      fetchLiveBoundary(code, request.signal).then(feature => {
        if (!active || request.signal.aborted) return;
        paint(code, feature); applied.add(code);
      }).catch(() => { /* The bundled simplified land remains available. */ }).finally(() => {
        if (pending.get(code) === request) pending.delete(code);
      });
    }
  }
  function schedule() {
    clearTimeout(timer);
    // Never parse or swap detail shapes for each pointer movement during a gesture.
    timer = setTimeout(update, 120);
  }
  map.on('moveend zoomend', schedule);
  if (map.getZoom() >= minZoom) schedule();
  return () => {
    active = false;
    map.off('moveend zoomend', schedule);
    clearTimeout(timer);
    for (const request of pending.values()) request.abort();
    pending.clear(); applied.clear();
  };
}
