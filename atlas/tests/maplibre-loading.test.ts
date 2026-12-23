import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, it} from 'vitest';

const source = (name: string) => readFileSync(resolve('src', name), 'utf8');

describe('MapLibre loading boundary', () => {
  it('keeps MapLibre JavaScript and styles behind dynamic imports', () => {
    const adapter = source('openfreemap-basemap.ts');
    expect(adapter).toContain("import('maplibre-gl')");
    expect(adapter).toContain("import('maplibre-gl/dist/maplibre-gl.css')");
    expect(adapter).not.toMatch(/^\s*import\s+(?!type\b)[^\n]*['"]maplibre-gl(?:\/[^'"]*)?['"]/m);
  });

  it('loads map-bearing routes only after the route has been selected', () => {
    const main = source('main.ts');
    expect(main).toContain("import('./map-page')");
    expect(main).toContain("import('./onsen-map')");
    expect(main).toContain("import('./mountain-map')");
  });
});
