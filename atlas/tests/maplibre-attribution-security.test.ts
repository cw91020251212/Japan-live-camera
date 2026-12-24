// @vitest-environment jsdom
import type {Map as MapLibreMap} from 'maplibre-gl';
import {describe, expect, it, vi} from 'vitest';

describe('MapLibre attribution security', () => {
  it('removes consecutive event-handler attributes from an untrusted source attribution', async () => {
    if (!window.URL.createObjectURL) {
      Object.defineProperty(window.URL, 'createObjectURL', {value: () => 'blob:maplibre-worker'});
    }
    const {AttributionControl} = await import('maplibre-gl');
    const container = document.createElement('div');
    const maliciousAttribution = '<details open onload="window.__xssProbe=1" ontoggle="window.__xssProbe=1">untrusted</details>';
    const sources = {
      untrusted: {used: true, usedForTerrain: false, getSource: () => ({attribution: maliciousAttribution})},
      trusted: {used: true, usedForTerrain: false, getSource: () => ({attribution: 'Trusted map source'})},
    };
    const map = {
      style: {
        sourceCaches: sources,
        tileManagers: sources,
      },
      _getUIString: () => 'Toggle attribution',
      getCanvasContainer: () => container,
      on: vi.fn(),
      off: vi.fn(),
    } as unknown as MapLibreMap;

    const control = new AttributionControl({compact: true});
    const element = control.onAdd(map);
    document.body.append(element);

    expect(element.querySelector('[onload], [ontoggle]')).toBeNull();
    expect(element.textContent).toContain('Trusted map source');
    control.onRemove();
  });
});
