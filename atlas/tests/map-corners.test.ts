import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (name: string) => readFileSync(`src/${name}`, 'utf8');
const css = source('map-corners.css').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = Array.from(css.matchAll(/([^{}]+)\{([^{}]+)\}/g));

describe('map corner styling contract', () => {
  it('uses only the shared radius tokens and never changes sizing or clipping', () => {
    expect(rules.length).toBeGreaterThan(0);
    for (const [, , declarations] of rules) {
      expect(declarations.trim()).toMatch(/^border-radius: var\(--atlas-radius-(control|panel|inner)\);$/);
    }
    for (const token of ['control', 'panel', 'inner']) {
      expect(css).toContain(`var(--atlas-radius-${token})`);
    }
  });

  it('scopes every selector to a map route and excludes canvases, geography and markers', () => {
    for (const [, selectors] of rules) {
      // Split only selector-list commas, not commas inside :is().
      const list = selectors.split(/,(?![^()]*\))/).map(selector => selector.trim());
      for (const selector of list) {
        expect(selector).toMatch(/^\.(ma-map-page|pa-atlas)\s/);
        expect(selector).not.toMatch(/(?:pa-svg|pa-shape|pa-inset|ma-marker|ma-camera-marker|ma-cluster-marker|leaflet-tile|leaflet-marker)/);
        expect(selector).not.toMatch(/\.(ma-map-stage|ma-map-canvas|leaflet-container)$/);
      }
    }
    expect(css).toContain('.pa-atlas .pa-sheet:not(.is-fullscreen)');
    expect(css).not.toContain('.pa-sheet.is-fullscreen');
    expect(source('atlas-fullscreen.css')).toContain('border-radius: 0 !important;');
  });

  it('loads the shared override after each route and its styled component imports', () => {
    const live = source('map-page.ts');
    for (const dependency of ['map-page.css', 'map-workspace.css', 'live-boundary.css', 'camera-priority.css', 'camera-basemap']) {
      expect(live.indexOf(dependency)).toBeLessThan(live.indexOf('map-corners.css'));
    }
    expect(live).toMatch(/function mapPoster\([\s\S]*?void import\("\.\/youtube-poster"\)\.then/);
    const atlas = source('prefecture-atlas.ts');
    for (const dependency of ['prefecture-atlas.css', 'atlas-pref-picker', 'atlas-fullscreen']) {
      expect(atlas.indexOf(dependency)).toBeLessThan(atlas.indexOf('map-corners.css'));
    }
  });

  it('qualifies later-loading component selectors rather than relying only on CSS order', () => {
    expect(css).toContain('.ma-map-page .ma-map-stage .ma-map-canvas .leaflet-control-zoom.leaflet-bar a::before');
    expect(css).toContain('.pa-atlas .pa-sheet .pa-toolbar .pa-picker .pa-picker-toggle');
    expect(css).toContain('.pa-atlas .pa-sheet .pa-actions button');
    expect(css).toContain('.ma-map-page .ma-map-dock .ma-map-poster');
  });
});
