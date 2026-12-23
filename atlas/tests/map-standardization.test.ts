import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (name: string) => readFileSync(`src/${name}`, 'utf8');
const layout = source('map-layout.css');
const hasSharedMobileHeight = (selector: string) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `${escapedSelector}\\s*\\{[^}]*height:min\\(70dvh,680px\\)!important;\\s*min-height:420px!important;\\s*max-height:680px!important;`,
  ).test(layout);
};

describe('Atlas map visual standards', () => {
  it('loads the shared map sizing rules from the application shell', () => {
    expect(source('main.ts')).toContain("import './map-layout.css';");
  });

  it('keeps one shared mobile height for all full-page map surfaces', () => {
    for (const selector of [
      '.ma-map-stage:not(.is-fullscreen)',
      '.wh-map-frame:not(.is-fullscreen) .wh-map',
      '.mt-map-frame:not(:fullscreen):not(.mt-map-expanded) .mt-map',
      '.hm-map-frame:not(.is-fullscreen) .hm-map-surface',
      '.pa-sheet:not(.is-fullscreen)',
      '.castle-map-frame:not(.is-fullscreen) .castle-map',
    ]) {
      expect(hasSharedMobileHeight(selector), `${selector} must use the common height`).toBe(true);
    }
  });

  it('does not force normal mobile heights on fullscreen or expanded maps', () => {
    expect(layout).toContain('.wh-map-frame:not(.is-fullscreen) .wh-map');
    expect(layout).toContain('.mt-map-frame:not(:fullscreen):not(.mt-map-expanded) .mt-map');
    expect(layout).toContain('.castle-map-frame:not(.is-fullscreen) .castle-map');
    expect(layout).not.toMatch(/^\s*\.(wh-map|mt-map|castle-map)\s*\{\s*height:/m);
  });

  it('uses one national overview and quarter-step zoom for the Leaflet map routes', () => {
    for (const file of ['heritage-map.ts', 'mountain-map.ts', 'onsen-map.ts', 'castle-map.ts']) {
      const page = source(file);
      expect(page).toContain("from './japan-map-standards'");
      expect(page).toContain('fitJapanOverview(map)');
      expect(page).toContain('zoomSnap:0.25');
    }
    expect(source('regions.ts')).toContain('[122, 24, 149, 46]');
    expect(source('map-page.ts')).toContain('zoomSnap: 0.25');
  });

  it('allows national bounds to fit narrow phones without hiding the terrain basemap', () => {
    expect(source('heritage-map.ts')).toContain('minZoom:3');
    expect(source('mountain-map.ts')).toContain('minZoom:3,maxZoom:17,zoomControl:true');
    expect(source('mountain-map.ts')).toContain("pane:'mt-base-pane',minZoom:3,minNativeZoom:4");
    expect(source('mountain-map.ts')).toContain("pane:'mt-relief-pane',minZoom:5,minNativeZoom:5");
    expect(source('mountain-map.ts')).toContain("pane:'mt-shade-pane',minZoom:5,minNativeZoom:4");
  });

  it('gives the history SVG the standard map height without counting its timeline', () => {
    expect(layout).toContain('.hm-map-frame:not(.is-fullscreen) { height:auto!important;');
    expect(hasSharedMobileHeight('.hm-map-frame:not(.is-fullscreen) .hm-map-surface')).toBe(true);
  });

  it('marks explanatory notes for the common map-note treatment', () => {
    for (const [file, className] of [
      ['heritage-map.ts', 'wh-data-note'],
      ['mountain-map.ts', 'mt-note'],
      ['onsen-map.ts', 'on-map-note'],
      ['prefecture-atlas.ts', 'pa-note'],
      ['castles.ts', 'castle-page-note'],
    ]) {
      expect(source(file)).toContain(`${className} atlas-map-note`);
    }
    expect(source('castle-map.ts')).toContain('castle-map-credit atlas-map-note');
    expect(layout).toContain('#main .atlas-map-note');
  });

  it('marks full map source disclosures for one shared presentation', () => {
    for (const [file, className] of [
      ['heritage-map.ts', 'wh-sources'],
      ['history-map.ts', 'hm-sources'],
      ['mountain-map.ts', 'mt-sources'],
      ['map-page.ts', 'ma-map-source'],
    ]) {
      expect(source(file)).toContain(`${className} atlas-map-sources`);
    }
    expect(layout).toContain('#main .atlas-map-sources');
  });

  it('provides a refresh control on every full-page map route', () => {
    for (const file of ['heritage-map.ts', 'prefecture-atlas.ts', 'mountain-map.ts', 'onsen-map.ts', 'castle-map.ts']) {
      expect(source(file), `${file} must render the shared refresh control`).toContain('atlasMapRefreshMarkup()');
    }
    expect(source('map-page.ts')).toContain('createAtlasMapRefreshButton()');
    expect(source('history-map.ts')).toContain('class="hm-refresh atlas-map-refresh"');
  });

  it('loads the shared 34 by 34 map-control standard', () => {
    expect(source('main.ts')).toContain("import './map-control-standard.css';");
    expect(source('map-control-standard.css')).toContain('width:34px!important');
    expect(source('map-control-standard.css')).toContain('height:34px!important');
  });

  it('keeps the prefecture toolbar controls in one responsive layout flow', () => {
    const controls = source('map-control-standard.css');
    expect(controls).toContain('.pa-sheet .pa-toolbar>.pa-picker{margin-left:94px}');
    expect(controls).toContain('.pa-sheet .pa-toolbar .atlas-map-refresh{position:static}');
    expect(controls).not.toContain('.pa-sheet .pa-toolbar .atlas-map-refresh{top:0;left:42px}');
    expect(controls).not.toContain('.pa-sheet .pa-toolbar>.pa-picker{margin-left:94px!important}');
  });
});
