// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountHistory} from '../src/history-map';
import {PREF_GEOMETRY} from '../src/prefecture-geometry';
import {PREFECTURES} from '../src/regions';

const PALETTE=['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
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
    const asset=url.match(/(?:prefecture-boundaries\/\d{2}\.json|history-data\/[^/]+\.geojson)$/)?.[0];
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
  it('uses the exact 47-piece atlas geometry, regional colors, labels and fullscreen arrow, without a road basemap',()=>{
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const pieces=Array.from(svg.querySelectorAll<SVGGElement>('.hm-prefecture'));
    expect(pieces).toHaveLength(47);
    for(const pref of PREFECTURES){
      const piece=svg.querySelector<SVGGElement>(`.hm-prefecture[data-code="${pref.code}"]`)!;
      const shape=piece.querySelector<SVGPathElement>('.hm-pref-shape')!;
      expect(shape.getAttribute('d')).toBe(PREF_GEOMETRY[pref.code].d);
      expect(piece.getAttribute('role')).toBe('button');
      expect(piece.getAttribute('tabindex')).toBe('0');
      expect(shape.getAttribute('fill')).toBe(pref.code==='01'?'#82b58e':PALETTE[PREF_GEOMETRY[pref.code].color]);
    }
    expect(new Set(pieces.map(piece=>piece.querySelector('.hm-pref-shape')?.getAttribute('fill')))).toEqual(new Set(['#82b58e',...PALETTE]));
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
    expect(root.textContent).toContain('信濃國 → 長野縣');
    expect(root.textContent).toContain('不是逐年精確疆界');
  });

  it('loads and clips the 1868 historic and 2019 prefecture boundaries over the same atlas',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    expect(svg.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(svg.querySelectorAll('.hm-old-boundary')).toHaveLength(featureCount('history-data/provinces-1868.geojson'));
    expect(svg.querySelector('.hm-current-layer')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-current-okinawa-layer')?.getAttribute('clip-path')).toBe('url(#hm-okinawa-inset-clip)');
    expect(svg.querySelector('.hm-old-layer')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-current-boundary[data-code="20"]')?.classList.contains('is-focus')).toBe(true);
    expect(svg.querySelector('.hm-old-boundary.is-focus')?.getAttribute('data-name')).toBe('信濃');
    expect(svg.querySelector('.hm-old-boundary.is-focus')?.getAttribute('stroke')).toBe('#b94d2d');
  });

  it('keeps the draggable year control, 1871/1876 events, and correct 2019 layer state',async()=>{
    await waitForLayers();
    const range=root.querySelector<HTMLInputElement>('.hm-year-range')!;
    const output=root.querySelector<HTMLOutputElement>('.hm-year-output')!;
    const status=root.querySelector<HTMLElement>('.hm-timeline-status')!;
    const event=root.querySelector<HTMLElement>('.hm-event-current')!;
    range.value='1871';range.dispatchEvent(new Event('input',{bubbles:true}));
    expect(output.value).toBe('1871 年');
    expect(status.textContent).toContain('信濃分屬長野縣與筑摩縣');
    expect(event.textContent).toBe(status.textContent);
    root.querySelector<HTMLButtonElement>('[data-year="1876"]')!.click();
    expect(output.value).toBe('1876 年');
    expect(status.textContent).toContain('筑摩縣廢止');
    expect(event.textContent).toContain('信濃全域由長野縣統治');
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    expect(output.value).toBe('2019 年');
    expect(status.textContent).toContain('MLIT 都道府縣資料切片');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.opacity).toBe('1');
    expect(root.querySelector<SVGGElement>('.hm-old-layer')?.style.display).toBe('none');
  });

  it('loads the optional partial 1868 domain grouping only when selected',async()=>{
    const toggle=root.querySelector<HTMLInputElement>('[data-domain-layer]')!;
    toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-domain-boundary')).toHaveLength(featureCount('history-data/domains-1868.geojson')));
    expect(root.querySelector('.hm-domain-note')?.hasAttribute('hidden')).toBe(false);
    expect(root.querySelector('.hm-domain-layer')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
  });
});
