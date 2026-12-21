// @vitest-environment jsdom
import L from 'leaflet';
import {expect, it, vi} from 'vitest';
import {fitJapanOverview, JAPAN_OVERVIEW_BOUNDS} from '../src/japan-map-standards';

it.each([282, 337, 580])('fits the national overview with padding at map width %ipx', (width) => {
  const node = document.createElement('div');
  document.body.append(node);
  const clientWidth = vi.spyOn(node, 'clientWidth', 'get').mockReturnValue(width);
  const clientHeight = vi.spyOn(node, 'clientHeight', 'get').mockReturnValue(520);
  const map = L.map(node, {minZoom: 3, maxZoom: 18, zoomSnap: 0.25});
  try {
    fitJapanOverview(map);
    expect(map.getBounds().contains(JAPAN_OVERVIEW_BOUNDS)).toBe(true);
    expect(map.getZoom()).toBeGreaterThanOrEqual(3);
    expect(map.getZoom()).toBeLessThanOrEqual(5);
  } finally {
    map.remove();
    clientWidth.mockRestore();
    clientHeight.mockRestore();
    node.remove();
  }
});
