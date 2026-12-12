// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountHistory} from '../src/history-map';
import {PREF_GEOMETRY,PREF_COASTLINE} from '../src/prefecture-map-geometry';
import {PREFECTURES} from '../src/regions';
import {HISTORY_LAND_UNDERLAYS} from '../src/history-land-underlay';

function readJson(path:string):unknown{return JSON.parse(readFileSync(`public/${path}`,'utf8'));}
function featureCount(path:string):number{return(readJson(path) as{features:unknown[]}).features.length;}
let root:HTMLElement;

beforeEach(()=>{
  document.body.innerHTML='<main id="history-test"></main>';
  root=document.querySelector<HTMLElement>('#history-test')!;
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
    const url=String(input);
    const asset=url.match(/(?:prefecture-boundaries\/(?:\d{2}\.json|internal-borders\.geojson)|history-data\/[^/]+\.geojson)$/)?.[0];
    if(!asset)throw new Error(`Unexpected map asset: ${url}`);
    return{ok:true,json:async()=>readJson(asset)} as unknown as Response;
  }));
  mountHistory(root);
});

afterEach(()=>{root?.remove();document.body.innerHTML='';vi.unstubAllGlobals();vi.restoreAllMocks();});

async function waitForLayers():Promise<void>{
  await vi.waitFor(()=>{
    expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(root.querySelectorAll('.hm-static-1868 .hm-slice-boundary')).toHaveLength(73);
    for(const year of ['1920','1950','2000'])expect(root.querySelectorAll(`.hm-static-${year} .hm-slice-boundary`)).toHaveLength(47);
  });
}

describe('Japan historical map slices and five-capitals/seven-circuits overlay',()=>{
  it('preserves the exact 47-piece atlas, Okinawa inset, fullscreen arrow, and compact six-slice timeline',()=>{
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const pieces=Array.from(svg.querySelectorAll<SVGGElement>('.hm-prefecture'));
    expect(pieces).toHaveLength(47);
    for(const pref of PREFECTURES){
      const shape=svg.querySelector<SVGPathElement>(`.hm-prefecture[data-code="${pref.code}"] .hm-pref-shape`)!;
      expect(shape.getAttribute('d')).toBe(PREF_GEOMETRY[pref.code].d);
      expect(shape.getAttribute('fill')).toBe('#d3ded5');
      expect(shape.hasAttribute('stroke')).toBe(false);
    }
    expect(svg.querySelector('#hm-okinawa-inset-clip path')?.getAttribute('d')).toBe(PREF_GEOMETRY['47'].d);
    expect(svg.querySelector('.hm-land-underlay')?.getAttribute('d')).toBe(PREF_COASTLINE);
    expect(svg.querySelector('.leaflet-tile-pane, .leaflet-control-attribution, image')).toBeNull();
    const fullscreen=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    expect(fullscreen.hasAttribute('data-icon-only')).toBe(true);
    expect(fullscreen.querySelectorAll('svg')).toHaveLength(2);
    expect(root.querySelector('.hm-map-frame')?.contains(root.querySelector('.hm-timeline'))).toBe(true);
    expect(Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year]')).map(b=>b.dataset.year)).toEqual(['bakumatsu','1868','1920','1950','2000','2019']);
    expect(root.querySelector('.hm-year-range')?.getAttribute('max')).toBe('5');
    expect(root.querySelector('[data-year="1886"]')).toBeNull();
    expect(root.querySelector('[data-year="1871"], [data-year="1876"]')).toBeNull();
    expect(root.querySelector('.hm-roads')).not.toBeNull();
    expect(root.querySelector('.hm-heading h1')?.textContent).toContain('五畿七道');
    expect(root.querySelector('.hm-legend')?.textContent).toContain('舊國按各國分色');
    expect(root.querySelectorAll('.hm-year-buttons button')).toHaveLength(7);
    expect(root.querySelector('[data-map-view="roads"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector<HTMLElement>('.hm-roads')?.hidden).toBe(true);
  });

  it('loads 68 Bakumatsu countries, 73 original 1868 features, and all 47 prefectures in each later slice',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    expect(svg.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(svg.querySelectorAll('.hm-old-boundaries')).toHaveLength(1);
    expect(svg.querySelectorAll('.hm-static-1868 .hm-slice-boundary')).toHaveLength(featureCount('history-data/provinces-1868.geojson'));
    expect(svg.querySelector('.hm-static-1868 [data-name="陸中"]')).not.toBeNull();
    expect(svg.querySelectorAll('.hm-static-1920 .hm-slice-boundary')).toHaveLength(47);
    expect(svg.querySelector('.hm-static-1920 [data-code="13"]')?.getAttribute('data-name')).toBe('東京府');
    expect(svg.querySelector('.hm-static-1950 [data-code="13"]')?.getAttribute('data-name')).toBe('東京都');
    expect(svg.querySelector('.hm-static-2000 [data-code="47"]')?.getAttribute('data-name')).toBe('沖繩県');
    expect(svg.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(svg.querySelectorAll('.hm-current-boundaries')).toHaveLength(1);
    expect(svg.querySelector('.hm-current-boundary[data-code="20"]')?.getAttribute('fill')).not.toBe('none');
  });

  it('makes the ancient road/circuit grouping explicit while retaining individual country outlines and labels',async()=>{
    await waitForLayers();
    const fill=(name:string)=>root.querySelector(`.hm-old-boundary[data-name="${name}"]`)!.getAttribute('fill');
    const separateHistory=[fill('伊賀'),fill('伊勢')];
    expect(separateHistory[0]).not.toBe(separateHistory[1]);
    expect(root.querySelector<SVGGElement>('.hm-road-names')?.style.display).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    expect(root.querySelector<HTMLElement>('.hm-timeline')?.hidden).toBe(false);
    const slider=root.querySelector<HTMLInputElement>('.hm-year-range')!;
    expect(slider.disabled).toBe(true);
    slider.value='2';slider.dispatchEvent(new Event('input',{bubbles:true}));
    expect(root.querySelector('[data-map-view="roads"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector<HTMLElement>('.hm-roads')?.hidden).toBe(false);
    expect(root.querySelector('[data-map-view="roads"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(fill('伊賀')).toBe(fill('伊勢'));
    expect(fill('伊賀')).not.toBe(fill('信濃'));
    const rows=Array.from(root.querySelectorAll<HTMLElement>('.hm-road-item'));
    expect(rows).toHaveLength(8);
    for(const label of ['五畿','東海道','東山道','北陸道','山陰道','山陽道','南海道','西海道'])expect(root.querySelector('.hm-road-list')?.textContent).toContain(label);
    expect(root.querySelector('.hm-road-list')?.textContent).toContain('陸奧、出羽');
    expect(root.querySelector('.hm-road-list')?.textContent).toContain('武藏');
    expect(root.querySelector('.hm-road-list')?.textContent).toContain('壹岐、對馬');
    const routeFills=new Set(Array.from(root.querySelectorAll<SVGPathElement>('.hm-old-boundary')).map(p=>p.getAttribute('fill')));
    expect(routeFills.size).toBe(8);
    const routeLabels=Array.from(root.querySelectorAll<SVGTextElement>('.hm-road-label'));
    expect(routeLabels).toHaveLength(8);
    for(const label of routeLabels){expect(label.getAttribute('transform')).toBeNull();expect(label.textContent).toBeTruthy();}
    expect(root.querySelectorAll('.hm-old-boundary[data-name="陸奥"]')).toHaveLength(1);
    expect(root.querySelectorAll('.hm-old-boundary[data-name="信濃"]')).toHaveLength(1);
    expect(rows.every(row=>row.querySelector('a[href]'))).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-year="bakumatsu"]')!.click();
    expect(root.querySelector<HTMLElement>('.hm-timeline')?.hidden).toBe(false);
    expect(slider.disabled).toBe(false);
    expect([fill('伊賀'),fill('伊勢')]).toEqual(separateHistory);
    expect(root.querySelector<SVGGElement>('.hm-road-names')?.style.display).toBe('none');
  });

  it('credits actual data dates, full-country coverage, old-country exclusions, and the 1886 licensing decision',()=>{
    const sources=root.querySelector('.hm-sources')!.textContent!;
    expect(sources).toContain('1886年切片省略');
    expect(sources).toContain('CC BY-SA 4.0');
    expect(sources).toContain('CC BY-NC');
    expect(sources).toContain('1920-01-01');
    expect(sources).toContain('1950-10-01');
    expect(sources).toContain('美國軍政管理');
    expect(sources).toContain('2000-10-01');
    expect(sources).toContain('不含北海道');
    expect(sources).toContain('北海道至沖繩');
    expect(sources).toContain('退化');
    expect(sources).toContain('幕末期近世村領域');
    expect(sources).toContain('1600年');
    expect(sources).toContain('1603年');
    expect(sources).toContain('不是同期實測疆界');
    expect(root.querySelector('.hm-sources a[href="https://www.archives.go.jp/exhibition/digital/ieyasu/history.html"]')).not.toBeNull();
    expect(root.querySelector('[data-year="bakumatsu"]')?.textContent).toContain('68國');
    expect(root.querySelector('[data-year="1868"]')?.textContent).toContain('部分');
  });

  it('switches only between discrete, sourced slices and preserves map, boundary, and label controls',async()=>{
    await waitForLayers();
    const range=root.querySelector<HTMLInputElement>('.hm-year-range')!;
    const output=root.querySelector<HTMLOutputElement>('.hm-year-output')!;
    range.value='3';range.dispatchEvent(new Event('input',{bubbles:true}));
    expect(output.value).toBe('1950');
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('1950-10-01');
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('美國軍政');
    expect(root.querySelector<HTMLElement>('.hm-static-1950')?.style.display).toBe('');
    expect(root.querySelector<HTMLElement>('.hm-static-1920')?.style.display).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    expect(output.value).toBe('2019');
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('2019-01-01');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('');
    expect(root.querySelector<SVGGElement>('.hm-old-layer')?.style.display).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('none');
    expect(root.querySelector<SVGGElement>('.hm-old-layer')?.style.display).toBe('');
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    expect(output.value).toBe('2019');
    expect(root.querySelector<SVGGElement>('.hm-current-layer')?.style.display).toBe('');
    const boundary=root.querySelector<HTMLInputElement>('[data-boundary-layer]')!;
    boundary.click();
    expect(root.querySelector('.hm-slices')?.classList.contains('hm-boundaries-hidden')).toBe(true);
    const labels=root.querySelector<HTMLInputElement>('[data-label-layer]')!;
    labels.click();
    expect(root.querySelector('.hm-slices')?.classList.contains('hm-labels-hidden')).toBe(true);
    expect(root.querySelector('.hm-zoom-in')).not.toBeNull();
    expect(root.querySelector('.hm-zoom-out')).not.toBeNull();
    expect(root.querySelector('.wh-fullscreen')?.querySelector('svg')).not.toBeNull();
    const css=readFileSync('src/history-map.css','utf8');
    expect(css).toContain('#30343a');
    expect(root.querySelector('.hm-static-1920 .hm-slice-boundary')?.getAttribute('stroke')).toBe('#30343a');
  });

  it('keeps country and road labels horizontal, collision-aware, and the same screen size while zooming',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!,world=root.querySelector<SVGGElement>('.hm-world')!;
    const assertCounterScaled=()=>{
      const scale=Number(world.getAttribute('transform')!.match(/^matrix\(([^ ]+)/)![1]);
      for(const label of Array.from(root.querySelectorAll<SVGTextElement>('.hm-overlay-label'))){
        expect(parseFloat(label.style.fontSize)*scale).toBeCloseTo(15,4);
        expect(label.getAttribute('transform')).toBeNull();
        expect(label.querySelector('tspan')).toBeNull();
      }
    };
    for(const year of ['bakumatsu','2019']){
      root.querySelector<HTMLButtonElement>(`[data-year="${year}"]`)!.click();
      svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-500,clientX:100,clientY:100,bubbles:true,cancelable:true}));
      svg.dispatchEvent(new WheelEvent('wheel',{deltaY:-500,clientX:100,clientY:100,bubbles:true,cancelable:true}));
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
      assertCounterScaled();
    }
  });

  it('loads the optional early-1868 domain grouping only when selected',async()=>{
    await waitForLayers();
    root.querySelector<HTMLButtonElement>('[data-year="1868"]')!.click();
    const toggle=root.querySelector<HTMLInputElement>('[data-domain-layer]')!;
    expect(toggle.disabled).toBe(false);
    toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-domain-boundary')).toHaveLength(featureCount('history-data/domains-1868.geojson')));
    expect(root.querySelector<SVGGElement>('.hm-domain-layer')?.style.display).toBe('');
    expect(root.querySelector('.hm-domain-shapes')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
  });

  it('shows a direct load-failure state without blocking the page',async()=>{
    const fetch=vi.mocked(globalThis.fetch);fetch.mockRejectedValue(new Error('offline'));
    root.innerHTML='';mountHistory(root);
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('載入失敗'));
  });
});
