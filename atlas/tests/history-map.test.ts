// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountHistory} from '../src/history-map';
import {PREFECTURES} from '../src/regions';
import {HISTORY_LAND_UNDERLAYS} from '../src/history-land-underlay';

function readJson(path:string):unknown{return JSON.parse(readFileSync(`public/${path}`,'utf8'));}
function featureCount(path:string):number{return(readJson(path) as{features:unknown[]}).features.length;}
let root:HTMLElement;

beforeEach(()=>{
  document.body.innerHTML='';
  if(!root){root=document.createElement('main');root.id='history-test';}
  document.body.append(root);
  vi.stubGlobal('fetch',vi.fn(async(input:RequestInfo|URL)=>{
    const url=String(input),pathname=new URL(url,location.origin).pathname.replace(/^\/atlas\//,'').replace(/^\//,'');
    if(pathname==='history-data/manifest.json')return{ok:true,json:async()=>readJson(pathname)} as unknown as Response;
    const asset=pathname.match(/(?:prefecture-boundaries\/(?:\d{2}\.json|internal-borders\.geojson|coastline-2019\.geojson)|history-data\/[^/]+\.geojson)$/)?.[0];
    if(!asset)throw new Error(`Unexpected map asset: ${url}`);
    return{ok:true,json:async()=>readJson(asset)} as unknown as Response;
  }));
  mountHistory(root);
});

afterEach(()=>{root?.remove();document.body.innerHTML='';vi.unstubAllGlobals();vi.restoreAllMocks();});

async function waitForLayers():Promise<void>{
  // Historical slices are intentionally lazy: exercise each public selector
  // before asserting that every source layer remains available.
  for(const year of ['1868','1920','1950','2000','2019']){
    root.querySelector<HTMLButtonElement>(`[data-year="${year}"]`)!.click();
    await vi.waitFor(()=>expect(root.querySelector(`[data-year="${year}"]`)?.getAttribute('aria-pressed')).toBe('true'));
    if(year==='2019')await vi.waitFor(()=>{
      expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('2019-01-01');
      expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
      expect(root.querySelectorAll('.hm-current-boundaries')).toHaveLength(1);
      expect(root.querySelectorAll('.hm-current-label')).toHaveLength(47);
    },{timeout:5000});
  }
  root.querySelector<HTMLButtonElement>('[data-year="bakumatsu"]')!.click();
  await vi.waitFor(()=>{
    expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(root.querySelectorAll('.hm-static-1868 .hm-slice-boundary')).toHaveLength(73);
    for(const year of ['1920','1950','2000'])expect(root.querySelectorAll(`.hm-static-${year} .hm-slice-boundary`)).toHaveLength(47);
  });
}

describe('Japan historical map slices and five-capitals/seven-circuits overlay',()=>{
  it('preserves the exact 47-piece atlas, Okinawa inset, fullscreen arrow, and compact six-slice timeline',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const pieces=Array.from(svg.querySelectorAll<SVGGElement>('.hm-prefecture'));
    expect(pieces).toHaveLength(47);
    for(const pref of PREFECTURES){
      const shape=svg.querySelector<SVGPathElement>(`.hm-prefecture[data-code="${pref.code}"] .hm-pref-shape`)!;
      expect(shape.getAttribute('d')).toBe(svg.querySelector<SVGPathElement>(`.hm-current-boundary[data-code="${pref.code}"]`)?.getAttribute('d'));
      expect(shape.getAttribute('fill')).toBe('url(#hm-gradient-d3ded5)');
      expect(shape.hasAttribute('stroke')).toBe(false);
    }
    expect(svg.querySelectorAll('#hm-mainland-clip path')).toHaveLength(46);
    expect(svg.querySelector('#hm-okinawa-inset-clip path')?.getAttribute('d')).toBe(svg.querySelector('.hm-prefecture[data-code="47"] .hm-pref-shape')?.getAttribute('d'));
    expect(svg.querySelector('.hm-land-underlay')?.getAttribute('d')).not.toBe('');
    expect(svg.querySelectorAll('.hm-coastline')).toHaveLength(2);
    expect(svg.querySelector('.hm-coastline')?.getAttribute('d')).toBeTruthy();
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
    const surface=root.querySelector<HTMLElement>('.hm-map-surface')!;
    expect(surface.querySelectorAll('.atlas-map-scroll-rail')).toHaveLength(2);
    expect(surface.contains(root.querySelector('.hm-timeline'))).toBe(false);
    expect(root.querySelectorAll('.hm-year-buttons button')).toHaveLength(7);
    expect(root.querySelector('[data-map-view="roads"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector<HTMLElement>('.hm-roads')?.hidden).toBe(true);
    const css=readFileSync('src/history-map.css','utf8');
    expect(css).toContain('@media(min-width:641px) and (max-width:1100px)');
    expect(css).toContain('.hm-year-buttons{grid-template-columns:repeat(4,minmax(0,1fr));}');
    expect(css).not.toContain('.hm-map-frame:has(.hm-timeline.is-roads) .hm-timeline{order:-1;}');
    const layoutCss=readFileSync('src/map-layout.css','utf8');
    expect(layoutCss).toMatch(/@media \(min-width:761px\)[\s\S]*\.hm-map-frame:not\(\.is-fullscreen\)\s*\{\s*height:auto!important;\s*min-height:0!important;\s*max-height:none!important;/);
  });

  it('removes the browser outline from focused SVG groups while keeping a visible shape-level keyboard focus',()=>{
    const prefecture=root.querySelector<SVGGElement>('.hm-prefecture[data-code="28"]')!;
    expect(prefecture.getAttribute('role')).toBe('button');
    expect(prefecture.getAttribute('tabindex')).toBe('0');
    const css=readFileSync('src/history-map.css','utf8');
    expect(css).toContain('.hm-prefecture:focus{outline:none}');
    expect(css).toContain('.hm-prefecture:focus-visible .hm-pref-shape{stroke:#a95919;stroke-width:2.5px;vector-effect:non-scaling-stroke;filter:brightness(.96)}');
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

  it('uses lower-left dark to upper-right light SVG gradients on historic and modern fills',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const gradient=svg.querySelector<SVGLinearGradientElement>('#hm-gradient-d97842')!;
    const stops=Array.from(gradient.querySelectorAll<SVGStopElement>('stop'));
    expect(gradient.getAttribute('x1')).toBe('0%');
    expect(gradient.getAttribute('y1')).toBe('100%');
    expect(gradient.getAttribute('x2')).toBe('100%');
    expect(gradient.getAttribute('y2')).toBe('0%');
    expect(stops.map(stop=>stop.getAttribute('offset'))).toEqual(['0%','100%']);
    expect(stops[0].getAttribute('stop-color')).not.toBe(stops[1].getAttribute('stop-color'));
    for(const selector of ['.hm-old-boundary','.hm-static-1920 .hm-slice-boundary','.hm-current-boundary','.hm-land-underlay','.hm-pref-shape']){
      expect(svg.querySelector<SVGPathElement>(selector)?.getAttribute('fill')?.startsWith('url(#hm-gradient-'),selector).toBe(true);
    }
  });

  it('keeps one 2019 modern coastline and land mask across every year and the five-circuits view',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!;
    const mask=()=>Array.from(svg.querySelectorAll<SVGPathElement>('#hm-mainland-clip path')).map(path=>path.getAttribute('d'));
    const coast=()=>Array.from(svg.querySelectorAll<SVGPathElement>('.hm-coastline')).map(path=>path.getAttribute('d'));
    const base=svg.querySelector<SVGPathElement>('.hm-land-underlay')!.getAttribute('d');
    const initialMask=mask(),initialCoast=coast();
    expect(initialMask).toHaveLength(46);
    expect(initialCoast).toHaveLength(2);
    expect(svg.querySelector('.hm-old-shapes')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    expect(svg.querySelector('.hm-old-borders')?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    for(const year of ['bakumatsu','1868','1920','1950','2000','2019']){
      root.querySelector<HTMLButtonElement>(`[data-year="${year}"]`)!.click();
      expect(mask()).toEqual(initialMask);
      expect(coast()).toEqual(initialCoast);
      expect(svg.querySelector('.hm-land-underlay')?.getAttribute('d')).toBe(base);
    }
    for(const year of ['1920','1950','2000']){
      expect(svg.querySelector(`.hm-static-${year} .hm-slice-boundary[data-code="47"]`)?.getAttribute('clip-path')).toBe('url(#hm-okinawa-inset-clip)');
      expect(svg.querySelector(`.hm-static-${year} .hm-static-borders .hm-boundary-network`)).not.toBeNull();
      expect(svg.querySelector(`.hm-static-${year} .hm-slice-boundary[data-code="01"]`)?.getAttribute('clip-path')).toBe('url(#hm-mainland-clip)');
    }
    root.querySelector<HTMLButtonElement>('[data-year="bakumatsu"]')!.click();
    expect(svg.querySelector('.hm-old-boundary[data-name="北海道"]')).toBeNull();
    expect(svg.querySelector('.hm-prefecture[data-code="01"] .hm-pref-shape')?.getAttribute('fill')).toBe('url(#hm-gradient-d3ded5)');
    root.querySelector<HTMLButtonElement>('[data-year="1868"]')!.click();
    expect(svg.querySelector('.hm-static-1868 .hm-slice-boundary[data-code="01"]')).toBeNull();
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    expect(mask()).toEqual(initialMask);
    expect(coast()).toEqual(initialCoast);
  });

  it('makes the ancient road/circuit grouping explicit while retaining individual country outlines and labels',async()=>{
    await waitForLayers();
    const fill=(name:string)=>root.querySelector(`.hm-old-boundary[data-name="${name}"]`)!.getAttribute('fill');
    const separateHistory=[fill('伊賀'),fill('伊勢')];
    expect(separateHistory[0]).not.toBe(separateHistory[1]);
    expect(root.querySelector<SVGGElement>('.hm-road-names')?.style.display).toBe('none');
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    expect(root.querySelector<HTMLElement>('.hm-timeline')?.hidden).toBe(false);
    expect(root.querySelector('.hm-timeline')?.classList.contains('is-roads')).toBe(true);
    expect(Array.from(root.querySelectorAll<HTMLButtonElement>('[data-year]')).every(button=>!button.hidden&&button.style.display!=='none')).toBe(true);
    expect(root.querySelectorAll('.hm-year-buttons [data-year]')).toHaveLength(6);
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
    expect(root.querySelectorAll('.hm-road-label, .hm-road-names text')).toHaveLength(0);
    const roadKey=root.querySelector<HTMLElement>('.hm-road-key')!;
    expect(roadKey.hidden).toBe(false);
    expect(root.querySelector('.hm-map-frame')?.contains(roadKey)).toBe(true);
    const legendItems=Array.from(roadKey.querySelectorAll<HTMLElement>('.hm-road-key-item'));
    expect(legendItems.map(item=>item.textContent?.trim())).toEqual(['五畿','東海道','東山道','北陸道','山陰道','山陽道','南海道','西海道']);
    const routeKuni:Record<string,string[]>={五畿:['山城','大和','河内','和泉','摂津'],東海道:['伊賀','伊勢','志摩','尾張','三河','遠江','駿河','伊豆','甲斐','相模','武蔵','安房','上総','下総','常陸'],東山道:['近江','美濃','飛騨','信濃','上野','下野','陸奥','出羽'],北陸道:['若狭','越前','加賀','能登','越中','越後','佐渡'],山陰道:['丹波','丹後','但馬','因幡','伯耆','出雲','石見','隠岐'],山陽道:['播磨','美作','備前','備中','備後','安芸','周防','長門'],南海道:['紀伊','淡路','阿波','讃岐','伊予','土佐'],西海道:['筑前','筑後','豊前','豊後','肥前','肥後','日向','大隅','薩摩','壱岐','対馬']};
    for(const item of legendItems){const name=item.textContent!.trim(),swatch=item.querySelector<HTMLElement>('i')!,country=routeKuni[name][0],roadColor=swatch.style.getPropertyValue('--road-color');expect(fill(country)).toBe(`url(#hm-gradient-${roadColor.slice(1)})`);}
    expect(root.querySelectorAll('.hm-road-key-item i')).toHaveLength(8);
    expect(root.querySelector('.hm-map-frame .wh-fullscreen')).not.toBeNull();
    expect(root.querySelectorAll('.hm-old-boundary[data-name="陸奥"]')).toHaveLength(1);
    expect(root.querySelectorAll('.hm-old-boundary[data-name="信濃"]')).toHaveLength(1);
    expect(rows.every(row=>row.querySelector('a[href]'))).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-year="bakumatsu"]')!.click();
    expect(root.querySelector<HTMLElement>('.hm-timeline')?.hidden).toBe(false);
    expect(root.querySelector('.hm-timeline')?.classList.contains('is-roads')).toBe(false);
    expect(slider.disabled).toBe(false);
    expect([fill('伊賀'),fill('伊勢')]).toEqual(separateHistory);
    expect(root.querySelector<SVGGElement>('.hm-road-names')?.style.display).toBe('none');
    expect(root.querySelector<HTMLElement>('.hm-road-key')?.hidden).toBe(true);
  });

  it('filters the road map to one accessible legend-button selection and restores every route on repeat',async()=>{
    await waitForLayers();
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('.hm-road-key-item'));
    expect(buttons).toHaveLength(8);
    expect(buttons.every(button=>button.type==='button'&&button.getAttribute('aria-pressed')==='false')).toBe(true);
    const tokaido=buttons.find(button=>button.dataset.roadFilter==='tokaido')!;
    const members=new Set(['伊賀','伊勢','志摩','尾張','三河','遠江','駿河','伊豆','甲斐','相模','武蔵','安房','上総','下総','常陸']);
    tokaido.click();
    expect(tokaido.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('只顯示東海道');
    const shapes=Array.from(root.querySelectorAll<SVGPathElement>('.hm-old-boundary'));
    expect(shapes.filter(path=>path.style.display!=='none')).toHaveLength(15);
    for(const path of shapes)expect(path.style.display).toBe(members.has(path.dataset.name||'')?'':'none');
    const labels=Array.from(root.querySelectorAll<SVGTextElement>('.hm-old-label'));
    expect(labels.filter(label=>!members.has(label.dataset.name||'')).every(label=>label.style.display==='none')).toBe(true);
    expect(root.querySelector('.hm-map-frame .wh-fullscreen')?.getAttribute('aria-label')).toBe('全螢幕');
    tokaido.click();
    expect(buttons.every(button=>button.getAttribute('aria-pressed')==='false')).toBe(true);
    expect(shapes.every(path=>path.style.display==='')).toBe(true);
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('再按一次顯示全部');
  });
  it('centers and fits each selected road group without resetting the historical controls',async()=>{
    await waitForLayers();
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    const buttons=Array.from(root.querySelectorAll<HTMLButtonElement>('.hm-road-key-item'));
    const paths=Array.from(root.querySelectorAll<SVGPathElement>('.hm-old-boundary'));
    const transform=()=>root.querySelector<SVGGElement>('.hm-world')!.getAttribute('transform')!;
    const initialScale=Number(transform().match(/^matrix\(([^ ]+)/)![1]);
    for(const button of buttons){
      button.click();
      expect(button.getAttribute('aria-pressed')).toBe('true');
      const matrix=transform().match(/^matrix\(([^ ]+) 0 0 [^ ]+ ([^ ]+) ([^)]+)\)$/)!;
      const k=Number(matrix[1]),tx=Number(matrix[2]),ty=Number(matrix[3]);
      const visible=paths.filter(path=>path.style.display!=='none');
      const pairs=visible.flatMap(path=>{
        const numbers=(path.getAttribute('d')!.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
        return Array.from({length:numbers.length/2},(_,i)=>[numbers[i*2],numbers[i*2+1]] as const);
      });
      const xs=pairs.map(point=>point[0]),ys=pairs.map(point=>point[1]);
      expect(k).toBeGreaterThan(initialScale);
      expect(((Math.min(...xs)+Math.max(...xs))/2)*k+tx).toBeCloseTo(187.5,1);
      expect(((Math.min(...ys)+Math.max(...ys))/2)*k+ty).toBeCloseTo(225,1);
      expect(Math.min(...xs)*k+tx).toBeGreaterThanOrEqual(17);
      expect(Math.max(...xs)*k+tx).toBeLessThanOrEqual(358);
      expect(Math.min(...ys)*k+ty).toBeGreaterThanOrEqual(17);
      expect(Math.max(...ys)*k+ty).toBeLessThanOrEqual(433);
    }
    expect(root.querySelectorAll('[data-year]')).toHaveLength(6);
    expect(root.querySelector<HTMLInputElement>('.hm-year-range')?.disabled).toBe(true);
    expect(root.querySelector('.hm-map-frame .wh-fullscreen')).not.toBeNull();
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
    expect(css).toContain('.hm-coastline{fill:none;stroke:#000;');
    expect(css).toContain('.hm-boundary-network{stroke:#000;');
    expect(root.querySelector('.hm-static-1920 .hm-slice-boundary')?.getAttribute('stroke')).toBe('none');
    expect(root.querySelector('.hm-static-1920 .hm-boundary-network')).not.toBeNull();
  });

  it('keeps country and road labels horizontal, collision-aware, and the same screen size while zooming',async()=>{
    await waitForLayers();
    const svg=root.querySelector<SVGSVGElement>('.hm-svg')!,world=root.querySelector<SVGGElement>('.hm-world')!;
    const assertCounterScaled=(selector:string)=>{
      const scale=Number(world.getAttribute('transform')!.match(/^matrix\(([^ ]+)/)![1]);
      for(const label of Array.from(root.querySelectorAll<SVGTextElement>(selector))){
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
      assertCounterScaled(year==='2019'?'.hm-current-label':'.hm-old-label');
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

  it('reuses the history data preload URL and verifies unchanged data without refetching geometry',async()=>{
    const fetch=vi.mocked(globalThis.fetch);
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    const startupUrls=fetch.mock.calls.map(([input])=>String(input));
    expect(startupUrls.filter(url=>url.endsWith('/history-data/provinces-1868-dissolved.geojson'))).toHaveLength(1);
    expect(startupUrls.filter(url=>url.endsWith('/history-data/provinces-1868-internal-borders.geojson'))).toHaveLength(1);
    expect(startupUrls.some(url=>url.includes('v=unversioned'))).toBe(false);
    fetch.mockClear();
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('已清除暫存'));
    const refreshUrls=fetch.mock.calls.map(([input])=>String(input));
    expect(refreshUrls.some(url=>url.match(/history-data\/manifest\.json\?refresh=/))).toBe(true);
    expect(refreshUrls.some(url=>url.includes('history-data/provinces-1868-dissolved.geojson?v='))).toBe(true);
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
  });

  it('locks repeated refresh clicks until manifest verification finishes',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    let completeManifest:(()=>void)|undefined;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    fetch.mockImplementation((input)=>{
      const url=String(input);
      if(url.includes('history-data/manifest.json?refresh='))return new Promise(resolve=>{completeManifest=()=>resolve({ok:true,json:async()=>readJson('history-data/manifest.json')} as unknown as Response);});
      return original(input);
    });
    const button=root.querySelector<HTMLButtonElement>('.hm-refresh')!;
    button.click();button.click();
    expect(button.disabled).toBe(true);
    await vi.waitFor(()=>expect(completeManifest).toBeTypeOf('function'));
    expect(fetch.mock.calls.filter(([input])=>String(input).includes('manifest.json?refresh='))).toHaveLength(1);
    completeManifest!();
    await vi.waitFor(()=>expect(button.disabled).toBe(false));
    expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('已清除暫存');
    expect(fetch.mock.calls.some(([input])=>String(input).includes('provinces-1868-dissolved.geojson?v='))).toBe(true);
  });

  it('applies a newer manifest only after reloading its active layer',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    const version=`sha256-${'a'.repeat(64)}`,manifest={...(readJson('history-data/manifest.json') as Record<string,unknown>),version,updatedAt:'2026-12-22T12:00:00Z'};
    fetch.mockImplementation((input)=>String(input).includes('history-data/manifest.json?refresh=')?Promise.resolve({ok:true,json:async()=>manifest} as unknown as Response):original(input));
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('已清除暫存'));
    expect(root.querySelector('.hm-data-status')?.textContent).toContain(version.slice(7,19));
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(fetch.mock.calls.some(([input])=>String(input).includes(`provinces-1868-dissolved.geojson?v=${version}`))).toBe(true);
  });

  it('resets successful refreshes to the initial map, layer, location, and fullscreen state',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    const world=root.querySelector<SVGGElement>('.hm-world')!,initialTransform=world.getAttribute('transform');
    root.querySelector<HTMLButtonElement>('[data-year="1868"]')!.click();
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-static-1868 .hm-slice-boundary')).toHaveLength(73));
    const domain=root.querySelector<HTMLInputElement>('[data-domain-layer]')!;
    domain.click();
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-domain-boundary')).toHaveLength(featureCount('history-data/domains-1868.geojson')));
    root.querySelector<HTMLInputElement>('[data-boundary-layer]')!.click();
    root.querySelector<HTMLInputElement>('[data-label-layer]')!.click();
    root.querySelector<HTMLButtonElement>('[data-map-view="roads"]')!.click();
    const roadFilter=root.querySelector<HTMLButtonElement>('[data-road-filter]')!;
    roadFilter.click();
    expect(world.getAttribute('transform')).not.toBe(initialTransform);
    const locationButton=root.querySelector<HTMLButtonElement>('.hm-user-location')!;
    let finishLocation:PositionCallback|undefined;
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success:PositionCallback)=>{finishLocation=success;}}});
    locationButton.click();
    finishLocation!({coords:{latitude:35.6,longitude:139.7,accuracy:10} as GeolocationCoordinates,timestamp:Date.now()} as GeolocationPosition);
    expect(root.querySelector<SVGCircleElement>('.hm-user-location-marker')?.hasAttribute('hidden')).toBe(false);
    locationButton.click();
    expect(locationButton.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('.wh-fullscreen')!.click();
    expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('true');
    window.sessionStorage.setItem('hm-pending-year','1868');
    const version=`sha256-${'e'.repeat(64)}`,manifest={...(readJson('history-data/manifest.json') as Record<string,unknown>),version,updatedAt:'2099-01-01T00:00:00Z'};
    fetch.mockImplementation((input)=>String(input).includes('history-data/manifest.json?refresh=')?Promise.resolve({ok:true,json:async()=>manifest} as unknown as Response):original(input));

    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('已清除暫存'));

    expect(root.querySelector<HTMLInputElement>('.hm-year-range')?.value).toBe('0');
    expect(root.querySelector('[data-year="bakumatsu"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[data-year="1868"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[data-map-view="roads"]')?.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[data-road-filter]')?.getAttribute('aria-pressed')).toBe('false');
    expect(domain.checked).toBe(false);
    expect(root.querySelector<HTMLInputElement>('[data-boundary-layer]')?.checked).toBe(true);
    expect(root.querySelector<HTMLInputElement>('[data-label-layer]')?.checked).toBe(true);
    expect(root.querySelector('.hm-slices')?.classList.contains('hm-boundaries-hidden')).toBe(false);
    expect(root.querySelector('.hm-slices')?.classList.contains('hm-labels-hidden')).toBe(false);
    expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('.hm-map-frame')?.classList.contains('is-fullscreen')).toBe(false);
    expect(locationButton.disabled).toBe(false);
    expect(root.querySelector<SVGCircleElement>('.hm-user-location-marker')?.hasAttribute('hidden')).toBe(true);
    finishLocation!({coords:{latitude:35.7,longitude:139.8,accuracy:10} as GeolocationCoordinates,timestamp:Date.now()} as GeolocationPosition);
    expect(root.querySelector<SVGCircleElement>('.hm-user-location-marker')?.hasAttribute('hidden')).toBe(true);
    await vi.waitFor(()=>expect(world.getAttribute('transform')).toBe(initialTransform));
    expect(window.sessionStorage.getItem('hm-pending-year')).toBeNull();
    expect(root.querySelector('.hm-data-status')?.textContent).toContain(version.slice(7,19));
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(fetch.mock.calls.some(([input])=>String(input).includes(`domains-1868.geojson?v=${version}`))).toBe(true);
  });

  it('rejects older manifests without changing the current map version',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    fetch.mockClear();
    const manifest={...(readJson('history-data/manifest.json') as Record<string,unknown>),version:`sha256-${'f'.repeat(64)}`,updatedAt:'2026-12-20T10:00:00Z'};
    fetch.mockImplementation((input)=>String(input).includes('history-data/manifest.json?refresh=')?Promise.resolve({ok:true,json:async()=>manifest} as unknown as Response):original(input));
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('更新失敗'));
    expect(root.querySelector('.hm-data-status')?.textContent).toContain('028916455f7c');
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(fetch.mock.calls.filter(([input])=>String(input).includes('.geojson'))).toHaveLength(0);
  });

  it('restores the previous geometry and version after an updated data request fails',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    root.querySelector<HTMLButtonElement>('[data-year="1920"]')!.click();
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-static-1920 .hm-slice-boundary')).toHaveLength(47));
    root.querySelector<HTMLInputElement>('[data-boundary-layer]')!.click();
    root.querySelector<HTMLInputElement>('[data-label-layer]')!.click();
    root.querySelector<HTMLButtonElement>('.hm-zoom-in')!.click();
    const transform=root.querySelector('.hm-world')?.getAttribute('transform');
    const version=`sha256-${'b'.repeat(64)}`,manifest={...(readJson('history-data/manifest.json') as Record<string,unknown>),version,updatedAt:'2026-12-22T12:01:00Z'};
    fetch.mockImplementation((input)=>{
      const url=String(input);
      if(url.includes('history-data/manifest.json?refresh='))return Promise.resolve({ok:true,json:async()=>manifest} as unknown as Response);
      if(url.includes(`prefectures-1920.geojson?v=${version}`))return Promise.reject(new Error('simulated data request failure'));
      return original(input);
    });
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('更新失敗'));
    expect(root.querySelectorAll('.hm-static-1920 .hm-slice-boundary')).toHaveLength(47);
    expect(root.querySelector('.hm-data-status')?.textContent).toContain('028916455f7c');
    expect(root.querySelector('[data-year="1920"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector<HTMLInputElement>('[data-boundary-layer]')?.checked).toBe(false);
    expect(root.querySelector<HTMLInputElement>('[data-label-layer]')?.checked).toBe(false);
    expect(root.querySelector('.hm-world')?.getAttribute('transform')).toBe(transform);
    expect(root.querySelector<HTMLButtonElement>('.hm-refresh')?.disabled).toBe(false);
  });

  it('rolls back the active layer when a refreshed GeoJSON collection is empty',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    root.querySelector<HTMLButtonElement>('[data-year="1920"]')!.click();
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-static-1920 .hm-slice-boundary')).toHaveLength(47));
    const version=`sha256-${'c'.repeat(64)}`,manifest={...(readJson('history-data/manifest.json') as Record<string,unknown>),version,updatedAt:'2026-12-22T12:02:00Z'};
    fetch.mockImplementation((input,init)=>{
      const url=String(input);
      if(url.includes('history-data/manifest.json?refresh='))return Promise.resolve({ok:true,json:async()=>manifest} as unknown as Response);
      if(url.includes(`prefectures-1920.geojson?v=${version}`))return Promise.resolve({ok:true,json:async()=>({type:'FeatureCollection',features:[]})} as unknown as Response);
      return original(input,init);
    });
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('更新失敗'));
    expect(root.querySelectorAll('.hm-static-1920 .hm-slice-boundary')).toHaveLength(47);
    expect(root.querySelector('.hm-data-status')?.textContent).toContain('028916455f7c');
  });

  it('reports an offline refresh without dropping the current map',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
    fetch.mockImplementation((input,init)=>String(input).includes('history-data/manifest.json?refresh=')?Promise.reject(new Error('offline')):original(input,init));
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('目前離線'));
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(root.querySelector<HTMLButtonElement>('.hm-refresh')?.disabled).toBe(false);
  });

  it('times out a stalled refresh request and preserves the current map',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    fetch.mockImplementation((input,init)=>{
      if(!String(input).includes('history-data/manifest.json?refresh='))return original(input,init);
      return new Promise((_resolve,reject)=>init?.signal?.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));
    });
    vi.useFakeTimers();
    try{
      root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
      await vi.advanceTimersByTimeAsync(20000);
      await Promise.resolve();await Promise.resolve();await Promise.resolve();
      expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('更新逾時');
      expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
      expect(root.querySelector<HTMLButtonElement>('.hm-refresh')?.disabled).toBe(false);
    }finally{vi.useRealTimers();}
  });

  it('aborts an in-flight refresh when the history route is remounted',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    let requestSignal:AbortSignal|undefined;
    fetch.mockImplementation((input,init)=>{
      if(!String(input).includes('history-data/manifest.json?refresh='))return original(input,init);
      requestSignal=init?.signal??undefined;
      return new Promise((_resolve,reject)=>requestSignal?.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));
    });
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(requestSignal).toBeDefined());
    mountHistory(root);
    expect(requestSignal?.aborted).toBe(true);
    await vi.waitFor(()=>expect(root.querySelector<HTMLButtonElement>('.hm-refresh')?.disabled).toBe(false));
  });

  it('does not let a delayed startup manifest downgrade a completed refresh',async()=>{
    const fetch=vi.mocked(globalThis.fetch),original=fetch.getMockImplementation()!;
    let finishInitial:(()=>void)|undefined;
    const oldManifest=readJson('history-data/manifest.json') as Record<string,unknown>;
    const newVersion=`sha256-${'d'.repeat(64)}`,newManifest={...oldManifest,version:newVersion,updatedAt:'2026-12-22T12:03:00Z'};
    fetch.mockImplementation((input,init)=>{
      const url=String(input);
      if(url.includes('history-data/manifest.json?refresh='))return Promise.resolve({ok:true,json:async()=>newManifest} as unknown as Response);
      if(url.includes('history-data/manifest.json'))return new Promise(resolve=>{finishInitial=()=>resolve({ok:true,json:async()=>oldManifest} as unknown as Response);});
      return original(input,init);
    });
    root.innerHTML='';mountHistory(root);
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain(newVersion.slice(7,19)));
    finishInitial!();
    await Promise.resolve();await Promise.resolve();
    expect(root.querySelector('.hm-data-status')?.textContent).toContain(newVersion.slice(7,19));
  });

  it('purges transient 2019 layers and uses no-store fetches when refreshing from 2019',async()=>{
    const fetch=vi.mocked(globalThis.fetch);
    await vi.waitFor(()=>expect(root.querySelector('.hm-data-status')?.textContent).toContain('資料版本：'));
    await vi.waitFor(()=>expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68));
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    await vi.waitFor(()=>{
      expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
      expect(root.querySelectorAll('.hm-current-boundaries')).toHaveLength(1);
      expect(root.querySelectorAll('.hm-current-label')).toHaveLength(47);
      expect(root.querySelectorAll('.hm-coastline-okinawa')).toHaveLength(1);
      expect(root.querySelectorAll('#hm-mainland-clip path')).toHaveLength(46);
    });
    fetch.mockClear();
    root.querySelector<HTMLButtonElement>('.hm-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('已清除暫存'));
    const refreshCalls=fetch.mock.calls.filter(([input])=>String(input).includes('history-data/'));
    expect(refreshCalls.length).toBeGreaterThan(0);
    expect(refreshCalls.every(([,init])=>init?.cache==='no-store')).toBe(true);
    expect(root.querySelector('[data-year="bakumatsu"]')?.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelectorAll('.hm-old-boundary')).toHaveLength(68);
    expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(0);
    expect(root.querySelectorAll('.hm-current-boundaries')).toHaveLength(0);
    expect(root.querySelectorAll('.hm-current-label')).toHaveLength(0);
    expect(root.querySelectorAll('.hm-coastline-okinawa')).toHaveLength(0);
    expect(root.querySelectorAll('#hm-mainland-clip path')).toHaveLength(1);
    root.querySelector<HTMLButtonElement>('[data-year="2019"]')!.click();
    await vi.waitFor(()=>{
      expect(root.querySelectorAll('.hm-current-boundary')).toHaveLength(47);
      expect(root.querySelectorAll('.hm-current-boundaries')).toHaveLength(1);
      expect(root.querySelectorAll('.hm-current-label')).toHaveLength(47);
    });
  });

  it('shows a direct load-failure state without blocking the page',async()=>{
    const fetch=vi.mocked(globalThis.fetch);fetch.mockRejectedValue(new Error('offline'));
    root.innerHTML='';mountHistory(root);
    await vi.waitFor(()=>expect(root.querySelector('.hm-timeline-status')?.textContent).toContain('載入失敗'));
  });
});
