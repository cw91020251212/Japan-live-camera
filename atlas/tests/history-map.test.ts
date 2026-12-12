// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountHistory} from '../src/history-map';
import {PREF_GEOMETRY,PREF_COASTLINE} from '../src/prefecture-map-geometry';
import {PREFECTURES} from '../src/regions';
import {HISTORY_LAND_UNDERLAYS} from '../src/history-land-underlay';

function readJson(path:string):unknown {
  return JSON.parse(readFileSync(`public/${path}`,'utf8'));
}
function featureCount(path:string):number {
  return (readJson(path) as {features:unknown[]}).features.length;
}
let root:HTMLElement;

beforeEach(()=>{
  document.body.innerHTML='<main id="history-test"></main>';
  root=document.querySelector<HTMLElement>('#history-test')!;
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
    const url=String(input);
    const asset=url.match(/(?:prefecture-boundaries\/(?:\d{2}\.json|internal-borders\.geojson)|history-data\/[^/]+\.geojson)$/)?.[0];
    if(!asset)throw new Error(`Unexpected map asset: ${url}`);
    return {ok:true,json:async()=>readJson(asset)} as unknown as Response;
  }));
  mountHistory(root);
});

afterEach(()=>{
  root?.remove();
  document.body.innerHTML='';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function waitForLayers():Promise<void> {
  await vi.waitFor(()=>{
    expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(root.querySelectorAll('.hm-old-boundary').length).toBeGreaterThan(0);
  });
}

describe('history map reused prefecture atlas and boundary overlays',()=>{
  it('uses the exact 47-piece atlas geometry as a neutral base with the fullscreen arrow, without a road basemap',()=>{
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const pieces=Array.from(svg.querySelectorAll<SVGGElement>('.hm-prefecture'));
    expect(pieces).toHaveLength(47);
    for(const pref of PREFECTURES){
      const piece=svg.querySelector<SVGGElement>(`.hm-prefecture[data-code="${pref.code}"]`)!;
      const shape=piece.querySelector<SVGPathElement>('.hm-pref-shape')!;
      expect(shape.getAttribute('d')).toBe(PREF_GEOMETRY[pref.code].d);
      expect(piece.getAttribute('role')).toBe('button');
      expect(piece.getAttribute('tabindex')).toBe('0');
      expect(shape.getAttribute('fill')).toBe('#d3ded5');
      expect(shape.hasAttribute('stroke')).toBe(false);
    }
    expect(svg.querySelectorAll('.hm-pref-label')).toHaveLength(0);
    expect(svg.querySelector('.leaflet-tile-pane, .leaflet-control-attribution, image')).toBeNull();
    expect(root.textContent).not.toContain('OpenStreetMap');
    const fullscreen=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    expect(fullscreen.hasAttribute('data-icon-only')).toBe(true);
    expect(fullscreen.querySelectorAll('svg')).toHaveLength(2);
    const frame=root.querySelector('.hm-map-frame')!;
    expect(frame.contains(root.querySelector('.hm-year-range'))).toBe(true);
    expect(frame.querySelectorAll('[data-year]')).toHaveLength(4);
    expect(root.querySelector('[data-year="1871"]')).not.toBeNull();
    expect(root.querySelector('[data-year="1876"]')).not.toBeNull();
    expect(root.querySelector('.hm-comparison')).toBeNull();
    expect(svg.querySelector('.hm-coastline')?.getAttribute('d')).toBe(PREF_COASTLINE);
    expect(root.querySelector('.hm-heading h1')?.textContent).toBe('日本歷史疆界地圖');
    expect(root.querySelector('.hm-heading div > p:not(.hm-kicker)')).toBeNull();
    expect(root.querySelector('.hm-map-help, .hm-domain-note, .hm-data-note')).toBeNull();
    expect(root.querySelector('.hm-legend')).not.toBeNull();
    expect(root.querySelector('.hm-sources')?.textContent).toContain('資料來源與授權');
    expect(root.querySelector('.hm-sources')?.textContent).toContain('CC BY-SA 4.0');
    expect(svg.hasAttribute('aria-describedby')).toBe(false);
  });

  it('fills the dissolved land silhouette and paints only stroke-free underlays below the era polygons',async()=>{
    await waitForLayers();
    const land=root.querySelector<SVGPathElement>('.hm-land-underlay')!;
    expect(land.getAttribute('d')).toBe(PREF_COASTLINE);
    expect(land.getAttribute('fill-rule')).toBe('evenodd');
    expect(land.getAttribute('stroke')).toBe('none');
    expect(land.getAttribute('pointer-events')).toBe('none');
    expect(land.compareDocumentPosition(root.querySelector('.hm-old-layer')!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const mainClip=root.querySelector<SVGPathElement>('#hm-mainland-clip path')!;
    expect(mainClip.getAttribute('d')).toBe(PREF_COASTLINE);
    expect(mainClip.getAttribute('clip-rule')).toBe('evenodd');
    expect(root.querySelector('#hm-okinawa-inset-clip path')?.getAttribute('d')).toBe(PREF_GEOMETRY['47'].d);
    expect(root.querySelector('#hm-okinawa-inset-clip rect')).toBeNull();
    const old=Array.from(root.querySelectorAll<SVGPathElement>('.hm-old-underlays path'));
    expect(old).toHaveLength(HISTORY_LAND_UNDERLAYS.length);
    for(const path of old){expect(path.getAttribute('stroke')).toBe('none');expect(path.getAttribute('fill')).not.toBe('none');}
    expect(root.querySelector('.hm-old-underlays')!.compareDocumentPosition(root.querySelector('.hm-old-boundary')!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(root.querySelectorAll('.hm-current-underlays path')).toHaveLength(46);
    expect(root.querySelector('.hm-current-okinawa-underlay')?.getAttribute('d')).toBe(PREF_GEOMETRY['47'].d);
    expect(root.querySelectorAll('.hm-current-underlays path:not([stroke="none"]),.hm-current-okinawa-underlay:not([stroke="none"])')).toHaveLength(0);
    expect(root.querySelector('.hm-current-underlays')!.compareDocumentPosition(root.querySelector('.hm-current-boundary')!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('loads filled and labelled 1868 and 2019 layers over the shared atlas',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    expect(svg.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(svg.querySelectorAll('.hm-old-boundary')).toHaveLength(featureCount('history-data/provinces-1868-dissolved.geojson'));
    expect(svg.querySelectorAll('.hm-current-boundaries')).toHaveLength(1);
    expect(svg.querySelectorAll('.hm-old-boundaries')).toHaveLength(1);
    expect(svg.querySelector('.hm-current-boundaries')?.getAttribute('d')?.length).toBeGreaterThan(0);
    expect(svg.querySelector('.hm-old-boundaries')?.getAttribute('d')?.length).toBeGreaterThan(0);
    expect(svg.querySelectorAll('.hm-current-boundary[stroke],.hm-old-boundary[stroke]')).toHaveLength(0);
    expect(svg.querySelector('.hm-current-borders')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-old-borders')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-current-shapes')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-current-okinawa-shapes')?.getAttribute('clip-path')).toBe('url(#hm-okinawa-inset-clip)');
    expect(svg.querySelector('.hm-old-shapes')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-old-names')?.hasAttribute('clip-path')).toBe(false);
    expect(svg.querySelector('.hm-current-names')?.hasAttribute('clip-path')).toBe(false);
    expect(svg.querySelectorAll('.hm-old-boundary[data-name="陸奥"]')).toHaveLength(1);
    expect(svg.querySelectorAll('.hm-old-boundary[data-name="出羽"]')).toHaveLength(1);
    expect(svg.querySelectorAll('.hm-current-boundary.is-focus, .hm-old-boundary.is-focus')).toHaveLength(0);
    expect(svg.querySelector('.hm-old-boundary[data-name="信濃"]')).not.toBeNull();
    expect(svg.querySelectorAll('.hm-current-label')).toHaveLength(47);
    expect(svg.querySelectorAll('.hm-old-label')).toHaveLength(featureCount('history-data/provinces-1868-dissolved.geojson'));
    expect(svg.querySelector('.hm-old-boundary:not(.is-focus)')?.getAttribute('fill')).not.toBe('none');
    expect(svg.querySelector('.hm-current-boundary[data-code="20"]')?.getAttribute('fill')).not.toBe('none');
    expect(svg.querySelector('.hm-old-layer')?.getAttribute('style')).toContain('opacity: 1');
    expect(svg.querySelector('.hm-current-layer')?.getAttribute('style')).toContain('display: none');
    expect(svg.querySelector('.hm-current-label[data-name="東京都"]')?.getAttribute('style')).toContain('display: none');
    expect(svg.querySelectorAll('.hm-old-label')).not.toHaveLength(0);
  });

  it('keeps the draggable year control, 1871/1876 events, and transitions boundaries, fills and names together',async()=>{
    await waitForLayers();
    const range=root.querySelector<HTMLInputElement>('.hm-year-range')!;
    const output=root.querySelector<HTMLOutputElement>('.hm-year-output')!;
    const status=root.querySelector<HTMLElement>('.hm-timeline-status')!;
    range.value='1871';range.dispatchEvent(new Event('input',{bubbles:true}));
    expect(output.value).toBe('1871 年');
    expect(status.textContent).toContain('廢藩置縣');
    expect(status.textContent).not.toContain('長野');
    root.querySelector<HTMLButtonElement>('[data-year="1876"]')!.click();
    expect(output.value).toBe('1876 年');
    expect(status.textContent).toContain('視覺過場');
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    expect(output.value).toBe('2019 年');
    expect(status.textContent).toContain('MLIT 都道府縣切片');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.opacity).toBe('1');
    expect(root.querySelector<SVGGElement>('.hm-old-layer')?.style.display).toBe('none');
    expect(root.querySelector<SVGPathElement>('.hm-current-boundary[data-code="20"]')?.getAttribute('fill')).not.toBe('none');
    const currentNames=Array.from(root.querySelectorAll<SVGTextElement>('.hm-current-label'));
    expect(currentNames).toHaveLength(47);
    expect(currentNames.filter(label=>label.style.display!=='none').length).toBeLessThan(47);
    for(const label of currentNames){
      expect(Number(label.getAttribute('font-size'))).toBe(15);
      expect(label.getAttribute('transform')).toBeNull();expect(label.querySelector('tspan')).toBeNull();
      expect(label.style.fontSize).toBe(currentNames[0].style.fontSize);
    }
    expect(currentNames.some(label=>label.style.display!== 'none')).toBe(true);
    expect(Array.from(root.querySelectorAll<SVGTextElement>('.hm-old-label')).every(label=>label.style.display==='none')).toBe(true);
    range.value='1943';range.dispatchEvent(new Event('input',{bubbles:true}));
    expect(root.querySelector<SVGGElement>('.hm-old-layer')?.style.display).toBe('');
    expect(Number(root.querySelector<SVGGElement>('.hm-old-layer')?.style.opacity)).toBeCloseTo(1-75/151,5);
    expect(Number(root.querySelector<SVGGElement>('.hm-current-layer')?.style.opacity)).toBeCloseTo(75/151,5);
    expect(Array.from(root.querySelectorAll<SVGTextElement>('.hm-old-label')).some(label=>label.style.display!== 'none')).toBe(true);
    expect(currentNames.every(label=>label.style.display==='none')).toBe(true);
    range.value='1944';range.dispatchEvent(new Event('input',{bubbles:true}));
    expect(Array.from(root.querySelectorAll<SVGTextElement>('.hm-old-label')).every(label=>label.style.display==='none')).toBe(true);
    expect(currentNames.some(label=>label.style.display!== 'none')).toBe(true);
    const currentToggle=root.querySelector<HTMLInputElement>('[data-current-layer]')!;
    currentToggle.checked=false;currentToggle.dispatchEvent(new Event('change',{bubbles:true}));
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('none');
    expect(currentNames.every(label=>label.style.display==='none')).toBe(true);
  });

  it('keeps names at 15px during continuous zoom before the gesture commits',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const world=root.querySelector<SVGGElement>('.hm-world')!;
    const assertCounterScaled=()=>{
      const scale=Number(world.getAttribute('transform')!.match(/^matrix\(([^ ]+)/)![1]);
      for(const label of Array.from(root.querySelectorAll<SVGTextElement>('.hm-overlay-label'))){
        expect(parseFloat(label.style.fontSize)*scale).toBeCloseTo(15,4);
        expect(label.getAttribute('transform')).toBeNull();
        expect(label.querySelector('tspan')).toBeNull();
      }
    };
    for(const year of [1868,2019]){
      root.querySelector<HTMLButtonElement>(`[data-year="${year}"]`)!.click();
      svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-500,clientX:100,clientY:100,bubbles:true,cancelable:true}));
      svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-500,clientX:100,clientY:100,bubbles:true,cancelable:true}));
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
      assertCounterScaled();
    }
  });

  it('loads the optional partial 1868 domain grouping only when selected',async()=>{
    const toggle=root.querySelector<HTMLInputElement>('[data-domain-layer]')!;
    toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-domain-boundary')).toHaveLength(featureCount('history-data/domains-1868.geojson')));
    expect(root.querySelector('.hm-domain-note')).toBeNull();
    expect(root.querySelector<SVGGElement>('.hm-domain-layer')?.style.display).toBe('');
    expect(root.querySelector('.hm-domain-shapes')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
  });
});
