import type L from 'leaflet';

/** Stable national overview used for each map's initial or reset view. */
export const JAPAN_OVERVIEW_BOUNDS: L.LatLngBoundsExpression = [[24, 122], [46, 149]];

export function fitJapanOverview(map: L.Map): void {
  map.fitBounds(JAPAN_OVERVIEW_BOUNDS, {padding: [24, 24], maxZoom: 5, animate: false});
}
