import type L from 'leaflet';
import type { LabelRect } from './mountain-map-labels';

export type LabelSizeCache = WeakMap<HTMLElement, { width: number; height: number }>;

const cachedMarkerLabels = new WeakMap<HTMLElement, Map<string, HTMLElement | null>>();

/** Cache marker-to-label element lookup so pan/zoom passes skip repeated querySelector walks. */
export function getCachedMarkerLabel(markerElement: HTMLElement, selector: string): HTMLElement | null {
  let bySelector = cachedMarkerLabels.get(markerElement);
  if (!bySelector) {
    bySelector = new Map();
    cachedMarkerLabels.set(markerElement, bySelector);
  }
  if (bySelector.has(selector)) return bySelector.get(selector) ?? null;
  const label = markerElement.querySelector<HTMLElement>(selector);
  bySelector.set(selector, label);
  return label;
}

/**
 * Batch-measure uncached label elements that are temporarily display:block via
 * `.is-measuring` so hidden labels (`display: none`) skip layout until needed.
 */
export function primeLabelSizes(labels: HTMLElement[], sizeCache: LabelSizeCache): void {
  const missing: HTMLElement[] = [];
  for (const label of labels) if (!sizeCache.has(label)) missing.push(label);
  if (!missing.length) return;
  for (const label of missing) label.classList.add('is-measuring');
  for (const label of missing) {
    const box = label.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) sizeCache.set(label, { width: box.width, height: box.height });
  }
  for (const label of missing) label.classList.remove('is-measuring');
}

/**
 * Measure a Leaflet marker icon and its inline label without forcing per-marker
 * layout reflows during pan/zoom when Leaflet's `_leaflet_pos` is present.
 * Falls back to `getBoundingClientRect()` in non-layout test environments.
 */
export function measureMarkerAndLabel(
  map: L.Map,
  mapRect: DOMRect | LabelRect,
  markerElement: HTMLElement,
  labelElement: HTMLElement,
  sizeCache: LabelSizeCache,
  iconWidth: number,
  iconHeight: number,
  anchorX: number,
  anchorY: number,
  labelOffsetX = 0,
  labelOffsetY = 0,
): { pin: LabelRect; label: LabelRect } {
  const pos = (markerElement as HTMLElement & { _leaflet_pos?: L.Point })._leaflet_pos;
  if (pos && typeof map.layerPointToContainerPoint === 'function') {
    const pt = map.layerPointToContainerPoint(pos);
    const left = mapRect.left + pt.x - anchorX;
    const top = mapRect.top + pt.y - anchorY;
    const pin: LabelRect = { left, top, right: left + iconWidth, bottom: top + iconHeight };
    let size = sizeCache.get(labelElement);
    if (!size) {
      const box = labelElement.getBoundingClientRect();
      size = { width: box.width, height: box.height };
      if (size.width > 0 && size.height > 0) sizeCache.set(labelElement, size);
    }
    const labelLeft = left + labelOffsetX;
    const labelTop = top + labelOffsetY;
    return {
      pin,
      label: { left: labelLeft, top: labelTop, right: labelLeft + size.width, bottom: labelTop + size.height },
    };
  }
  const pinBox = markerElement.getBoundingClientRect();
  const labelBox = labelElement.getBoundingClientRect();
  return {
    pin: { left: pinBox.left, top: pinBox.top, right: pinBox.right, bottom: pinBox.bottom },
    label: { left: labelBox.left, top: labelBox.top, right: labelBox.right, bottom: labelBox.bottom },
  };
}
