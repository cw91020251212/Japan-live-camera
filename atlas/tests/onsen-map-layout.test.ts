import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('onsen map uses the original Atlas map', () => {
  it('reuses the original prefecture basemap, picker, fullscreen, and map control components', () => {
    const source = readFileSync('src/onsen-map.ts', 'utf8');
    expect(source).toContain("from './camera-basemap'");
    expect(source).toContain("from './atlas-pref-picker'");
    expect(source).toContain("from './atlas-fullscreen'");
    expect(source).not.toContain('mountSharedBasemapControl');
    expect(source).not.toContain('<select class="on-prefecture">');
  });

  it('uses the original teardrop pin and zoom-triggered place-label behavior', () => {
    const source = readFileSync('src/onsen-map.ts', 'utf8');
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(source).toContain("from './mountain-map-labels'");
    expect(source).toContain("import './mountain-map.css'");
    expect(source).toContain('mt-pin-wrap');
    expect(source).toContain('mt-pin-path');
    expect(source).toContain('mt-marker-number');
    expect(source).toContain('mt-mountain-label');
    expect(source).toMatch(/getZoom\(\)\s*>=\s*8/);
    expect(source).toContain('visiblePlaceLabels');
    expect(source).toMatch(/zoomend moveend resize/);
    expect(css).not.toContain('.on-map-marker');
  });

  it('uses original Atlas map CSS instead of styling a replacement basemap control', () => {
    const source = readFileSync('src/onsen-map.ts', 'utf8');
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(source).toContain("import './map-page.css'");
    expect(css).not.toMatch(/\.on-map-frame\s+\.ma-map-basemap-control\s*\{/);
  });

  it('keeps footbath marker numbers centered even when Leaflet CSS loads later', () => {
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toMatch(/\.on-map\s+\.on-bath-map-marker\s*\{[^}]*display:\s*grid\s*;\s*place-items:\s*center/);
  });

  it('uses a light gray placeholder for the onsen search field', () => {
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toContain('.on-controls input::placeholder{color:#858d86;opacity:1}');
  });

  it('keeps the phone search field compact without an outer panel', () => {
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toContain('.on-controls{justify-content:center;gap:0;padding:0;border:0;border-radius:0;background:transparent}');
    expect(css).toContain('.on-controls .on-search{flex:0 1 280px;width:min(100%,280px);height:40px;min-height:40px;padding:5px 10px;font-size:.9rem;line-height:1.2;box-sizing:border-box}');
    expect(css).toContain('.on-search-row{position:relative;display:flex;align-items:center;');
    expect(css).toContain('.on-search-options{position:absolute;');
    expect(css).toContain('max-height:min(45dvh,360px);overflow:auto;overscroll-behavior:contain');
  });

  it('hides the live result count visually without removing it from assistive technology', () => {
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toContain('.on-status-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}');
  });

  it('aligns compact map controls at one size and tracks safe areas in fullscreen', () => {
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toContain('.on-map-frame.ma-map-page :is(.ma-map-basemap-control,.on-pref-picker-slot .pa-picker-toggle,.ma-user-location,.ma-map-fullscreen){width:34px;height:34px;min-height:34px}');
    expect(css).toContain('.on-map-frame .on-pref-picker-slot{position:absolute;z-index:700;top:10px;left:94px;');
    expect(css).toContain('.ma-map-stage.is-fullscreen .on-pref-picker-slot{top:max(10px,env(safe-area-inset-top,0px));left:calc(max(10px,env(safe-area-inset-left,0px)) + 84px)}');
    expect(css).toContain('.ma-map-stage.is-fullscreen .ma-user-location{top:max(10px,env(safe-area-inset-top,0px));right:calc(max(10px,env(safe-area-inset-right,0px)) + 42px)}');
  });

  it('matches the other Atlas maps on phones without a height handle', () => {
    const source = readFileSync('src/onsen-map.ts', 'utf8');
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(css).toMatch(/\.on-map-frame\.pa-sheet\.ma-map-stage\.ma-map-page\s*\{[^}]*height:\s*min\(70dvh,\s*680px\)[^}]*min-height:\s*420px[^}]*max-height:\s*680px/s);
    expect(css).not.toContain('on-map-resize-handle');
    expect(source).not.toContain('on-map-resize-handle');
  });

  it('matches shared mobile gutters and keeps side rails and map credits usable', () => {
    const source = readFileSync('src/onsen-map.ts', 'utf8');
    const css = readFileSync('src/onsen-map.css', 'utf8');
    expect(source).toContain("['left','right']");
    expect(source).toContain('ma-map-scroll-rail-${side}');
    expect(css).toContain('.on-page{width:calc(100% - 38px)}');
    expect(css).toContain('width:clamp(36px,12vw,48px)');
    expect(css).not.toContain('.on-map-frame .leaflet-bottom.leaflet-right{bottom:48px}');
  });
});
