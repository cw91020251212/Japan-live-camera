import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pagesRoutes } from '../scripts/pages-plugin';
import { PREFECTURES, REGIONS } from '../src/regions';

const read = (file: string) => readFileSync(`src/${file}`, 'utf8');
const zoomCss = read('map-zoom-controls.css');
const mapPageTs = read('map-page.ts');
const prefectureTs = read('prefecture-atlas.ts');
const historyTs = read('history-map.ts');
const heritageTs = read('heritage-map.ts');
const mountainTs = read('mountain-map.ts');
const castleTs = read('castle-map.ts');
const castleCss = read('castle-map.css');
const prefectureCss = read('prefecture-atlas.css');
const mountainCss = read('mountain-map.css');
const controlCss = read('map-control-standard.css');
const openFreeMapTs = read('openfreemap-basemap.ts');
const heritageCss = read('heritage-fullscreen.css');
const historyCss = read('history-map.css');
const pickerCss = read('atlas-pref-picker.css');
const userLocationCss = read('user-location.css');
const count = (source: string, pattern: RegExp) => [...source.matchAll(pattern)].length;

const mapRoutes = () => {
  const standalone = new Set(['prefecture-map', 'history', 'heritage', 'castles', 'mountains']);
  return pagesRoutes().filter(route => standalone.has(route) || route === 'map/all' || REGIONS.some(region => route === `map/${region.id}`));
};

describe('Atlas map inventory and shared overlay layout', () => {
  it('separates six implementations, fourteen routable pages and fourteen route-hosted map canvases', () => {
    const canvasRoots = [
      count(mapPageTs, /L\.map\s*\(/g),
      count(prefectureTs, /<svg id="pa-svg"/g),
      count(historyTs, /id="hm-interactive-map"/g),
      count(heritageTs, /L\.map\s*\(/g),
      count(mountainTs, /L\.map\s*\(/g),
      count(castleTs, /L\.map\s*\(/g),
    ];
    const routes = mapRoutes();
    const liveCamRoutes = routes.filter(route => route.startsWith('map/'));
    const standaloneRoutes = routes.filter(route => !route.startsWith('map/'));
    const routeHostedCanvases = liveCamRoutes.length + standaloneRoutes.length;

    expect(canvasRoots).toEqual([1, 1, 1, 1, 1, 1]);
    expect(canvasRoots).toHaveLength(6);
    expect(REGIONS).toHaveLength(8);
    expect(liveCamRoutes).toHaveLength(9);
    expect(standaloneRoutes).toHaveLength(5);
    expect(routes).toHaveLength(14);
    expect(routeHostedCanvases).toBe(14);
    expect(PREFECTURES).toHaveLength(47);
    expect(pagesRoutes().filter(route => route.startsWith('places/'))).toHaveLength(47);
    expect(pagesRoutes()).toContain('places/20');
  });

  it('places compact castle chooser and basemap controls inside the map', () => {
    expect(castleTs).toContain("L.control.zoom({position:'topleft'})");
    expect(castleCss).toMatch(/\.castle-map \.leaflet-control-zoom\s*\{[^}]*margin:\s*10px/s);
    expect(castleTs).toMatch(/<div class="castle-map-frame"><div class="castle-basemap-host">/);
    expect(castleTs).toContain('class="castle-picker-toggle"');
    expect(castleTs).toContain('<svg viewBox="0 0 24 24"');
    expect(castleTs).toContain('M6.5 6.1h11l-1.4 2H7.9zM8.2 8.1h7.6v3.2H8.2z');
    expect(castleTs).toContain('M1.5 15.4h21l-2.5 2.2H4zM4.2 17.2h15.6v3H4.2z');
    expect(castleCss).toMatch(/\.castle-picker-slot\{left:52px;max-width:calc\(100% - 162px\)/);
    expect(castleCss).toMatch(/\.castle-basemap-host\{position:absolute[^}]*left:94px/);
    expect(castleCss).toMatch(/\.castle-picker-panel\s*\{[^}]*top:\s*calc\(100% \+ 6px\);[^}]*left:\s*0/s);
    expect(castleTs).not.toMatch(/castle-picker[^`]*<input|<input[^`]*castle-picker/is);
    expect(castleCss).toContain('touch-action: pan-y');
  });

  it('keeps the icon-only LIVE CAM basemap options readable in every interactive state', () => {
    const mapCss = read('map-page.css');
    expect(mapCss).toMatch(/\.ma-map-basemap-select option\s*\{[^}]*color:\s*var\(--ma-ink\);[^}]*background-color:\s*var\(--ma-paper\)/s);
    expect(mapCss).toMatch(/\.ma-map-basemap-select option:hover,[^\{]*option:checked\s*\{[^}]*color:\s*#fff;[^}]*background-color:\s*#1d4ed8/s);
    expect(mapCss).toContain('.ma-map-basemap-select:focus-visible{outline:3px solid #153fa4');
  });

  it('aligns the prefecture map, mountain chooser, and their dropdowns to the same top-left pattern', () => {
    expect(prefectureCss).toMatch(/\.pa-toolbar\s*\{[^}]*top:\s*10px;[^}]*left:\s*10px/s);
    expect(prefectureCss).toMatch(/\.pa-toolbar>\.pa-picker\s*\{[^}]*margin-left:\s*94px/s);
    expect(pickerCss).toContain('height: 34px;');
    expect(prefectureCss).toMatch(/\.pa-actions \.pa-zoom\s*\{[^}]*top:\s*0;left:\s*0;[^}]*flex-direction:\s*column-reverse/s);
    expect(controlCss).toContain('.mt-map-frame :is(.atlas-map-refresh,.mt-picker-slot,.mt-basemap-host){top:10px!important}');
    expect(controlCss).toContain('.mt-map-frame:is(:fullscreen,.mt-map-expanded) :is(.atlas-map-refresh,.mt-picker-slot,.mt-basemap-host)');
    expect(mountainCss).not.toMatch(/\.mt-map-frame(?:[^}]*)\.(?:atlas-map-refresh|mt-picker-slot|mt-basemap-host)[^{]*\{[^}]*\b(?:top|left):/s);
    expect(mountainCss).toMatch(/\.mt-picker-slot\s*\{[^}]*z-index:\s*700/s);
    expect(mountainCss).toMatch(/\.mt-basemap-host\s*\{[^}]*z-index:\s*700/s);
    expect(pickerCss).toMatch(/top:\s*calc\(100% \+ 6px\);/);
  });

  it('keeps mountain basemap controls outside the map overlay and gives OpenFreeMap a measurable pane', () => {
    expect(mountainTs).toMatch(/<div class="mt-map-column"><div class="mt-map-frame"><div class="atlas-map-scroll-rail atlas-map-scroll-rail-left" aria-hidden="true"><\/div><div class="atlas-map-scroll-rail atlas-map-scroll-rail-right" aria-hidden="true"><\/div><div class="mt-basemap-host"><\/div>/);
    expect(mountainTs).toContain('<div class="mt-picker-slot"><div class="mt-picker"></div></div>');
    expect(historyTs).toContain('class="atlas-map-scroll-rail atlas-map-scroll-rail-left"');
    expect(prefectureTs).toContain('class="atlas-map-scroll-rail atlas-map-scroll-rail-right"');
    expect(castleTs).toContain('class="castle-map-scroll-rail castle-map-scroll-rail-left atlas-map-scroll-rail"');
    expect(mountainTs).toContain("compact:true");
    expect(read('shared-basemap-control.ts')).toContain("select.setAttribute('aria-label', '選擇地圖底圖')");
    expect(read('shared-basemap-control.css')).toContain('.atlas-basemap-control--icon .atlas-basemap-icon-select');
    expect(read('shared-basemap-control.ts')).toContain('x1="0%" y1="100%" x2="100%" y2="0%"');
    expect(read('shared-basemap-control.ts')).toContain('fillColor: prefectureGradientFill(index)');
    expect(openFreeMapTs).toContain('pane.style.width=`${size.x}px`');
    expect(openFreeMapTs).toContain('pane.style.height=`${size.y}px`');
    expect(openFreeMapTs).toContain('syncPaneSize();');
    expect(openFreeMapTs).toContain('const MAPLIBRE_ZOOM_OFFSET=-1;');
    expect(openFreeMapTs).toContain('zoom:leafletMap.getZoom()+MAPLIBRE_ZOOM_OFFSET');
    expect(openFreeMapTs).toContain('zoom:leafletMap.getZoom()+MAPLIBRE_ZOOM_OFFSET});');
    expect(mountainTs).toContain('zoomAnimation:false');
    expect(mountainTs).toContain('markerZoomAnimation:false');
    expect(read('mountain-map-picker.ts')).toContain('className=\'pa-picker-toggle mt-picker-toggle\'');
    expect(openFreeMapTs).toContain("leafletMap.getPane('mapPane') ?? mapContainer");
    expect(openFreeMapTs).toContain('if(pane.parentElement!==mapPane)mapPane.appendChild(pane)');
    expect(openFreeMapTs).toContain("pane.style.zIndex='250'");
    expect(openFreeMapTs).toContain('aroundOrigin.inverse().toString()');
    expect(openFreeMapTs).toContain("leafletMap.on('move zoom resize',sync)");
  });

  it('keeps the location control aligned with fullscreen on every Leaflet map', () => {
    expect(userLocationCss).toContain('.castle-map-frame.is-fullscreen .castle-user-location');
    expect(userLocationCss).toContain('.wh-map-frame.is-fullscreen .wh-user-location');
    expect(userLocationCss).toContain('.hm-map-frame.is-fullscreen .hm-user-location');
    expect(userLocationCss).toContain('.ma-map-stage.is-fullscreen .ma-user-location');
    expect(userLocationCss).toContain('.mt-map-frame:fullscreen .mt-user-location');
    expect(userLocationCss).toContain('.mt-map-frame.mt-map-expanded .mt-user-location');
    expect(userLocationCss).toContain('top:max(10px,env(safe-area-inset-top,0px))');
    expect(userLocationCss).toContain('right:calc(max(10px,env(safe-area-inset-right,0px)) + 42px)');
  });

  it('keeps numbered heritage markers in Leaflet absolute-positioning flow', () => {
    const heritageMapCss = read('heritage.css');
    expect(heritageMapCss).toMatch(/\.wh-map \.wh-marker\{[^}]*position:absolute[^}]*\}/);
    expect(heritageMapCss).not.toMatch(/\.wh-map \.wh-marker\{[^}]*position:relative[^}]*\}/);
    expect(heritageTs).toMatch(/<div class="wh-map-frame"><div class="wh-map-scroll-rail wh-map-scroll-rail-left atlas-map-scroll-rail" aria-hidden="true"><\/div><div class="wh-map-scroll-rail wh-map-scroll-rail-right atlas-map-scroll-rail" aria-hidden="true"><\/div><div class="wh-basemap-host"><\/div>/);
    expect(heritageTs).toContain('<h1 id="wh-title">日本世界遺產地圖</h1></div></div>');
    expect(heritageTs).not.toContain('從地圖或文字目錄選遺產');
    expect(heritageTs).not.toContain('← 選都道府縣');
    expect(heritageTs).toContain("mountSharedBasemapControl(map,get<HTMLElement>('.wh-basemap-host'),{compact:true})");
    expect(heritageTs).toContain('class="wh-map-scroll-rail wh-map-scroll-rail-left atlas-map-scroll-rail"');
    expect(heritageTs).toContain('class="wh-map-scroll-rail wh-map-scroll-rail-right atlas-map-scroll-rail"');
    expect(heritageMapCss).toContain('.wh-basemap-host{position:absolute');
    expect(read('map-layout.css')).toContain('.wh-map-frame:not(.is-fullscreen) .wh-map { height:min(70dvh,680px)!important;');
    expect(heritageMapCss).toContain('.wh-filter-panel>summary::after');
    expect(heritageMapCss).toContain('content:"▾"');
    expect(heritageMapCss).toContain('.wh-page{padding-top:clamp(8px,1.5vw,18px)}');
    expect(heritageMapCss).toContain('.wh-heading{margin-bottom:8px}');
    expect(heritageMapCss).toContain('@media(max-width:760px){.wh-page{padding-top:8px}}');
    expect(heritageMapCss).toContain('width:clamp(36px,12vw,48px);touch-action:pan-y');
    expect(heritageMapCss).toContain('.wh-map-frame.is-fullscreen .wh-map-scroll-rail{display:none}');
  });

  it('hides plus/minus controls on phone widths across Leaflet and SVG maps, without a desktop hide rule', () => {
    expect(zoomCss).toMatch(/@media\s*\(max-width:\s*760px\)\s*\{[^}]*\.leaflet-container \.leaflet-control-zoom,[^}]*\.pa-atlas[^}]*\.pa-zoom,[^}]*\.hm-page[^}]*\.hm-zoom-controls[^}]*display:\s*none !important/s);
    expect(zoomCss).not.toMatch(/\.leaflet-container \.leaflet-control-zoom\s*\{[^}]*display:\s*none/s);
    expect(zoomCss).not.toMatch(/@media\s*\(min-width/);
    expect(castleCss).toContain('.castle-map-frame.is-fullscreen .castle-picker-slot { left: calc(max(10px, env(safe-area-inset-left, 0px)) + 42px); }');
    expect(heritageCss).toContain('.wh-map');
    expect(historyCss).toContain('.hm-zoom-controls');
    expect(mapPageTs).toContain('toolbox.open = false');
    expect(mapPageTs).toContain("'ma-map-basemap-control'");
    expect(mapPageTs).toContain("'ma-map-fullscreen'");
    expect(mapPageTs).toContain("'ma-map-scroll-rail ma-map-scroll-rail-left atlas-map-scroll-rail'");
    expect(mapPageTs).toContain('cameraPopupThumbnail');
    expect(read('map-page.css')).toContain('.ma-map-stage.is-fullscreen');
    expect(read('map-page.css')).toContain('touch-action:pan-y');
    expect(read('map-page.css')).toContain('.ma-map-stage.is-fullscreen .ma-map-scroll-rail');
    expect(read('map-page.css')).toContain('.ma-map-page:has(.ma-toolbox[open]) .ma-map-stage');
    expect(read('map-page.css')).toContain('.ma-map-scroll-rail,.ma-map-basemap-control,.ma-map-fullscreen,.ma-user-location');
    expect(read('map-layout.css')).toContain('width: clamp(44px, 16vw, 72px);');
    expect(read('map-layout.css')).toContain('touch-action: pan-y;');
    const sharedMapCss=read('map-layout.css');
    expect(sharedMapCss).toContain('.ma-map-stage:not(.is-fullscreen)');
    expect(sharedMapCss).toContain('.wh-map-frame:not(.is-fullscreen)');
    expect(sharedMapCss).toContain('.mt-map-frame:not(:fullscreen):not(.mt-map-expanded)');
    expect(sharedMapCss).toContain('.hm-map-frame:not(.is-fullscreen)');
    expect(sharedMapCss).toContain('.pa-sheet:not(.is-fullscreen)');
    expect(sharedMapCss).toContain('--atlas-map-inset:19px');
    expect(sharedMapCss).toContain('.wh-page,.mt-page,.hm-page { padding-inline:var(--atlas-map-inset)!important; }');
    expect(sharedMapCss).toContain('margin-inline:0!important');
    expect(sharedMapCss).toContain('margin-inline:var(--atlas-map-inset)!important');
    expect(sharedMapCss).toContain('height:min(70dvh,680px)!important');
    expect(read('camera-basemap.ts')).toContain('camera-pref-gradient');
  });
});
