// @vitest-environment jsdom
import {beforeEach,afterEach,describe,expect,it,vi} from 'vitest';
import {PREFECTURES,REGIONS} from '../src/regions';
import {PREF_GEOMETRY,MAP_FRAME,PREF_COASTLINE,PREF_INTERNAL_BOUNDARIES} from '../src/prefecture-map-geometry';
import {PREFECTURE_ATLAS_LABELS} from '../src/prefecture-atlas-labels';
import {PREFECTURE_LABEL_FONT} from '../src/map-label-layout';
import {mountPrefectureAtlas} from '../src/prefecture-atlas';
import {readFileSync} from 'node:fs';

// Reuse the host so remounting disposes the previous atlas's browser listeners.
const root=document.createElement('main');
beforeEach(()=>{history.replaceState(null,'','/prefecture-map');document.body.append(root);});
afterEach(()=>{root.remove();vi.restoreAllMocks();});
const mount=(query='')=>mountPrefectureAtlas(root,new URLSearchParams(query));
const shapes=()=>Array.from(root.querySelectorAll<SVGAElement>('.pa-shape-link'));
const region=()=>root.querySelector<HTMLSelectElement>('.pa-more .pa-view select')!;
const pickedArea=(scope:string)=>{region().value=scope;region().dispatchEvent(new Event('change'));};
const fill=(s:Element)=>s.querySelector('path')!.getAttribute('fill');
const palette=['#a6cdb2','#f1b5a2','#e5ce88','#a8c8e4'];
const expectedFill=(code:string)=>`url(#pa-gradient-${(code==='01'?'#82b58e':palette[PREF_GEOMETRY[code].color]).slice(1)})`;
const button=(selector:string)=>root.querySelector<HTMLButtonElement>(selector)!;
const map=()=>root.querySelector<SVGSVGElement>('.pa-svg')!;
const zoom=()=>Number(map().dataset.zoom);
const visible=()=>Array.from(root.querySelectorAll<SVGTextElement>('.pa-name')).filter(t=>t.style.display!=='none');
const panel=()=>root.querySelector<HTMLElement>('.pa-picker-panel')!;
const option=(code:string)=>button(`.pa-picker-panel button[data-pref-code="${code}"]`);
const pick=(code:string)=>{
  if(button('.pa-picker-toggle').getAttribute('aria-expanded')!=='true')button('.pa-picker-toggle').click();
  option(code).click();
};
const matrix=()=>root.querySelector('.pa-world')!.getAttribute('transform')!.slice(7,-1).split(/\s+/).map(Number);
const coloured=()=>shapes().filter(s=>fill(s)?.startsWith('url(#pa-gradient-')).map(s=>s.dataset.mapCode);
const areaIds=REGIONS.filter(r=>r.id!=='hokkaido').map(r=>r.id);
type Bounds=[number,number,number,number];
function boundsFor(scope:string):Bounds {
  if(scope==='all')return [0,0,MAP_FRAME.width,MAP_FRAME.height];
  if(PREF_GEOMETRY[scope])return PREF_GEOMETRY[scope].bounds;
  // 九州 is the mainland area; the separate Okinawa inset has its own picker.
  const bounds=PREFECTURES.filter(p=>p.regionId===scope&&p.code!=='47').map(p=>PREF_GEOMETRY[p.code].bounds);
  return [Math.min(...bounds.map(b=>b[0])),Math.min(...bounds.map(b=>b[1])),Math.max(...bounds.map(b=>b[2])),Math.max(...bounds.map(b=>b[3]))];
}
function expectFit(scope:string,width=375,height=455){
  const [k,, ,ky,tx,ty]=matrix(),b=boundsFor(scope);
  expect(ky).toBe(k);
  const extra=areaIds.includes(scope as typeof areaIds[number])?Math.min(width,height)*.045:0;
  const left=7+extra,right=width-7-extra,top=50+extra,bottom=height-7-extra;
  const x1=b[0]*k+tx,x2=b[2]*k+tx,y1=b[1]*k+ty,y2=b[3]*k+ty;
  // The dataset bounds cover every drawn polygon, not only the largest mainland.
  expect(x1).toBeGreaterThanOrEqual(left-1e-6);expect(x2).toBeLessThanOrEqual(right+1e-6);
  expect(y1).toBeGreaterThanOrEqual(top-1e-6);expect(y2).toBeLessThanOrEqual(bottom+1e-6);
  expect(Math.min(Math.abs(x2-x1-(right-left)),Math.abs(y2-y1-(bottom-top)))).toBeLessThan(1e-6);
  expect((x1+x2)/2).toBeCloseTo((left+right)/2,6);
  expect((y1+y2)/2).toBeCloseTo((top+bottom)/2,6);
}
function expectSelection(code:string){
  const pref=PREFECTURES.find(p=>p.code===code)!;
  expect(coloured().sort()).toEqual(PREFECTURES.map(p=>p.code));
  for(const shape of shapes())expect(fill(shape)).toBe(expectedFill(shape.dataset.mapCode!));
  expect(root.querySelectorAll('.pa-shape-link.is-chosen')).toHaveLength(1);
  expect(root.querySelector('.pa-shape-link.is-chosen')!.getAttribute('aria-label')).toContain('目前查看');
  expect(option(code).getAttribute('aria-selected')).toBe('true');
  expect(panel().querySelectorAll('[aria-selected="true"]')).toHaveLength(1);
  expect(button('.pa-picker-toggle').textContent).toBe(pref.zh);
  expect(root.querySelector('.pa-status')!.textContent).toContain(`已標出${pref.zh}`);
}
const key=(target:Element,key:string)=>target.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
const rect=(width:number,height:number)=>({x:0,y:0,left:0,top:0,right:width,bottom:height,width,height,toJSON(){}} as DOMRect);

describe('continuously zoomable prefecture geography',()=>{
  it('starts with 47 full, uniformly sized horizontal labels that reveal progressively as the map zooms',()=>{
    mount();
    expect(shapes().map(s=>s.dataset.mapCode)).toEqual(PREFECTURES.map(p=>p.code));
    expect(new Set(shapes().map(fill)).size).toBeGreaterThanOrEqual(4);
    expect(root.querySelectorAll('.pa-svg defs linearGradient')).toHaveLength(5);
    for(const gradient of Array.from(root.querySelectorAll<SVGElement>('.pa-svg defs linearGradient'))){
      expect(gradient.getAttribute('x1')).toBe('0%');expect(gradient.getAttribute('y1')).toBe('100%');
      expect(gradient.getAttribute('x2')).toBe('100%');expect(gradient.getAttribute('y2')).toBe('0%');
    }
    expect(root.querySelectorAll('.pa-name')).toHaveLength(47);
    expect(root.querySelectorAll('.pa-shape-link .pa-shape[stroke]')).toHaveLength(0);
    expect(root.querySelectorAll('.pa-internal-boundaries')).toHaveLength(1);
    expect(root.querySelector('.pa-internal-boundaries')?.getAttribute('d')).toBe(PREF_INTERNAL_BOUNDARIES);
    expect(root.querySelector('.pa-boundary-layer')?.children).toHaveLength(2);
    expect(root.querySelector('.pa-coastline')?.getAttribute('d')).toBe(PREF_COASTLINE);
    const css=readFileSync('src/prefecture-atlas.css','utf8');
    expect(css).toContain('.pa-internal-boundaries,.pa-coastline {fill:none;stroke:#000;');
    expect(css).toContain('.pa-svg .pa-shape-link.is-chosen .pa-shape { stroke:#315c43;stroke-width:2px; }');
    expect(css).toContain('.pa-toolbar {align-items:center;gap:6px;}');
    expect(css).toContain('.pa-actions {position:relative;flex:0 0 auto;justify-content:flex-end;padding-left:0;}');
    expect(css).toContain('.pa-actions .pa-zoom,.pa-actions .pa-reset[hidden] {display:none!important;}');
    expect(css).toContain('.pa-sheet .pa-toolbar .atlas-map-refresh {position:static;}');
    expect(PREF_COASTLINE.match(/M/g)?.length).toBe(PREF_COASTLINE.match(/Z/g)?.length);
    expect(visible().length).toBeLessThan(47);
    const underlay=root.querySelector<SVGPathElement>('.pa-land-underlay')!;
    expect(underlay.getAttribute('d')).toBe(PREF_COASTLINE);
    expect(underlay.getAttribute('fill-rule')).toBe('evenodd');
    expect(underlay.getAttribute('stroke')).toBe('none');
    expect(underlay.getAttribute('pointer-events')).toBe('none');
    expect(underlay.compareDocumentPosition(root.querySelector('.pa-shape-link')!)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(root.querySelector('.pa-name.is-chosen')).toBeNull();
    expect(root.querySelector('.pa-label-layer')!.compareDocumentPosition(root.querySelector('.pa-shape-link')!)&Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    const fullscreen=button('.pa-fullscreen');
    expect(fullscreen.hasAttribute('data-icon-only')).toBe(true);expect(fullscreen.querySelectorAll('svg')).toHaveLength(2);
    expect(fullscreen.textContent).toBe('');expect(fullscreen.getAttribute('aria-label')).toBe('全螢幕');
    for(const t of Array.from(root.querySelectorAll<SVGTextElement>('.pa-name'))){
      const l=PREFECTURE_ATLAS_LABELS[t.dataset.mapCode!];
      expect(t.closest('.pa-label-link')?.getAttribute('data-map-code')).toBe(t.dataset.mapCode);
      expect(t.closest('.pa-label-link')?.getAttribute('href')).toBe(shapes().find(a=>a.dataset.mapCode===t.dataset.mapCode)?.getAttribute('href'));
      expect(t.closest('.pa-label-link')?.getAttribute('tabindex')).toBe('-1');
      expect(Number(t.getAttribute('x'))).toBe(l.x);expect(Number(t.getAttribute('y'))).toBe(l.y);
      expect(Number(t.getAttribute('font-size'))).toBe(PREFECTURE_LABEL_FONT);
      expect(t.getAttribute('vector-effect')).toBe('non-scaling-stroke');
      expect(t.getAttribute('transform')).toBeNull();expect(t.querySelector('tspan')).toBeNull();
    }
    expect(root.querySelector('.pa-leader,line,polyline,img,iframe,video,canvas,.leaflet-container')).toBeNull();
    for(const s of shapes()){
      expect(s.querySelector('path')!.getAttribute('d')).toBe(PREF_GEOMETRY[s.dataset.mapCode!].d);
      expect(s.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(30);
      expect(s.getAttribute('href')).toBe(`/places/${s.dataset.mapCode}`);
      expect(s.getAttribute('aria-label')).toContain(PREFECTURES.find(p=>p.code===s.dataset.mapCode)!.zh);
    }
    expect(map().getAttribute('viewBox')).toBe('0 0 375 455');expectFit('all');
    expect(button('.pa-out').disabled).toBe(true);expect(button('.pa-in').disabled).toBe(false);
    expect(button('.pa-reset').hidden).toBe(true);expect(root.querySelector('.pa-locate')).toBeNull();
  });

  it('puts all 47 prefecture choices in the map and only seven multi-prefecture areas in the footer',()=>{
    mount('pref=23');
    expect(button('.pa-picker-toggle').closest('.pa-sheet')).not.toBeNull();
    expect(button('.pa-picker-toggle').getAttribute('aria-controls')).toBe(panel().id);
    expect(panel().hidden).toBe(true);expect(button('.pa-picker-toggle').getAttribute('aria-expanded')).toBe('false');
    const options=Array.from(panel().querySelectorAll<HTMLButtonElement>('button[data-pref-code]'));
    expect(options.map(o=>o.dataset.prefCode)).toEqual(PREFECTURES.map(p=>p.code));
    for(const p of PREFECTURES){expect(option(p.code).getAttribute('aria-label')).toBe(p.zh);expect(option(p.code).getAttribute('type')).toBe('button');}
    expect(Array.from(region().options).filter(o=>!o.disabled).map(o=>o.value)).toEqual(areaIds);
    expect(region().querySelector('option[value="subject"],option[value="all"],option[value="hokkaido"],option[value="okinawa"]')).toBeNull();
    expect(root.querySelectorAll('.pa-locate')).toHaveLength(1);
    expect(button('.pa-locate').closest('.pa-foot')).not.toBeNull();expect(button('.pa-locate').closest('.pa-sheet')).toBeNull();
  });

  it('changes scale in every area without replacing links and resets to the unobstructed national fit',()=>{
    mount();const anchor=shapes()[22];
    for(const scope of areaIds){
      pickedArea(scope);expect(history.state.atlasCamera.scope).toBe(scope);expectFit(scope);
      const before=zoom(),transform=matrix();
      button('.pa-in').click();expect(zoom()).toBeGreaterThan(before);expect(matrix()).not.toEqual(transform);
      expect(history.state.atlasCamera.scope).toBe('free');
      button('.pa-out').click();expect(zoom()).toBeCloseTo(before,3);expect(shapes()[22]).toBe(anchor);
    }
    button('.pa-reset').click();expect(zoom()).toBeCloseTo(1,3);expectFit('all');expect(region().value).toBe('');
  });

  it.each(PREFECTURES)('fits every drawn island of $zh, selects and repaints in place, and refits on reselection',pref=>{
    mount('pref=23');const anchors=new Map(shapes().map(a=>[a.dataset.mapCode,a]));const url=location.href;
    pick(pref.code);expectFit(pref.code);expectSelection(pref.code);
    expect(history.state.atlasCamera).toMatchObject({code:'23',selected:pref.code,scope:pref.code});
    expect(location.href).toBe(url);expect(region().value).toBe('');
    expect(panel().hidden).toBe(true);expect(button('.pa-picker-toggle').getAttribute('aria-expanded')).toBe('false');
    for(const a of shapes())expect(a).toBe(anchors.get(a.dataset.mapCode));
    // Every name remains available in its county link; only readable names
    // are painted, and the selected county always wins collision filtering.
    expect(root.querySelectorAll('.pa-name')).toHaveLength(47);
    expect(visible().map(t=>t.dataset.mapCode)).toContain(pref.code);
    const fitted=matrix(),close=zoom();expect(close).toBeGreaterThan(1);
    button('.pa-in').click();expect(zoom()).toBeGreaterThan(close);expect(matrix()).not.toEqual(fitted);
    expect(visible().length).toBeGreaterThan(1);
    button('.pa-out').click();expect(zoom()).toBeCloseTo(close,3);expectSelection(pref.code);
    button('.pa-in').click();
    pick(pref.code);expect(matrix()).toEqual(fitted);expectFit(pref.code);expectSelection(pref.code);
    button('.pa-reset').click();expectFit('all');expectSelection(pref.code);
    expect(history.state.atlasCamera).toMatchObject({code:'23',selected:pref.code,scope:'all'});
  });

  it.each(['01','47'])('uses the same prefecture fit for picker and footer origin %s without duplicate area options',code=>{
    mount(`pref=${code}`);pick(code);const fitted=matrix();
    button('.pa-reset').click();button('.pa-locate').click();expect(matrix()).toEqual(fitted);
    expectFit(code);expectSelection(code);expect(history.state.atlasCamera.scope).toBe(code);expect(region().value).toBe('');
  });

  it('regains the original origin highlight on locate while reset preserves the newly chosen prefecture',()=>{
    mount('pref=23&area=kanto&find=爱知&unwanted=https://example.com');
    expect(root.querySelector('.pa-land-underlay')?.getAttribute('fill')).toBe('url(#pa-gradient-a6cdb2)');
    pick('47');expectSelection('47');
    expect(root.querySelector('.pa-back')!.textContent).toContain('愛知縣');expect(button('.pa-locate').textContent).toContain('愛知縣');
    button('.pa-reset').click();expectSelection('47');expectFit('all');
    button('.pa-locate').click();expectSelection('23');expectFit('23');
    expect(visible().map(t=>t.textContent)).toContain('愛知縣');expect(root.querySelector('line,.pa-leader')).toBeNull();
    const back=new URL(root.querySelector<HTMLAnchorElement>('.pa-back')!.href);
    expect(back.pathname).toBe('/places/23');expect(back.searchParams.get('find')).toBe('爱知');
    for(const a of Array.from(root.querySelectorAll('a')))expect(a.getAttribute('href')).not.toContain('example.com');
  });

  it('refreshes to the original prefecture and national view without losing the directory return context',()=>{
    history.replaceState(null,'','/prefecture-map?pref=23&area=kanto&find=Aichi&unwanted=discard#old');
    mount('pref=23&area=kanto&find=Aichi');pick('47');
    expect(history.state.atlasCamera.selected).toBe('47');
    button('.atlas-map-refresh').click();
    const url=new URL(location.href);
    expect(url.searchParams.get('pref')).toBe('23');
    expect(url.searchParams.get('area')).toBe('kanto');
    expect(url.searchParams.get('find')).toBe('Aichi');
    expect(url.searchParams.has('unwanted')).toBe(false);
    expect(url.hash).toBe('');expect(history.state).toBeNull();
    mount(url.search.slice(1));expectFit('all');expectSelection('23');
  });

  it('restores stored free cameras and selected prefectures independently of the origin, retaining safe directory links',()=>{
    mount('pref=23&area=kansai&find=愛知&redirect=bad');pick('47');button('.pa-in').click();key(map(),'ArrowLeft');
    const before=matrix(),state={...history.state.atlasCamera};expect(state.scope).toBe('free');
    history.replaceState({...history.state,other:'keep'},'');mount('pref=23&area=kansai&find=愛知');
    expect(matrix()).toEqual(before);expectSelection('47');expect(history.state.other).toBe('keep');
    button('.pa-in').click();expect(history.state.atlasCamera.code).toBe('23');expect(history.state.atlasCamera.selected).toBe('47');
    for(const sel of ['.pa-shape-link[data-map-code="23"]','.pa-directory','.pa-back']){
      const href=new URL(root.querySelector(sel)!.getAttribute('href')!,location.origin);
      expect(href.searchParams.get('area')).toBe('kansai');expect(href.searchParams.get('find')).toBe('愛知');expect(href.searchParams.has('redirect')).toBe(false);
      if(sel==='.pa-directory')expect(href.hash).toBe('#regions');else expect(href.pathname).toBe('/places/23');
    }
    button('.pa-reset').click();mount('pref=23');expectFit('all');expectSelection('47');
    mount('pref=01');expectFit('all');expectSelection('01');
  });

  it.each([['subject','23'],['hokkaido','01'],['okinawa','47']])('maps legacy history scope %s to prefecture %s and refits instead of replaying stale sizing',(oldScope,code)=>{
    history.replaceState({atlasCamera:{code:'23',selected:'47',scope:oldScope,zoom:9,cx:340,cy:350}},'');
    mount('pref=23');expectFit(code);expectSelection(code);expect(region().value).toBe('');
    pick(code);expect(history.state.atlasCamera.scope).toBe(code);
  });

  it.each(['13','47','kanto'])('refits saved scope %s against a new frame rather than restoring its old zoom',scope=>{
    mount('pref=23');if(PREF_GEOMETRY[scope])pick(scope);else pickedArea(scope);
    const old=matrix();
    const original=Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype,'getBoundingClientRect').mockImplementation(function(this:Element){
      return this.matches('.pa-svg')?rect(800,600):original.call(this);
    });
    mount('pref=23');expect(map().getAttribute('viewBox')).toBe('0 0 800 600');expect(matrix()).not.toEqual(old);expectFit(scope,800,600);
    expect(history.state.atlasCamera.scope).toBe(scope);
    if(PREF_GEOMETRY[scope])expectSelection(scope);else expect(region().value).toBe(scope);
  });

  it('returns focus to the closed picker, keeps list navigation off the camera, and focuses the map on reset',()=>{
    mount('pref=23');const toggle=button('.pa-picker-toggle');toggle.focus();toggle.click();
    expect(document.activeElement).toBe(option('23'));const before=matrix();
    key(option('23'),'End');expect(document.activeElement).toBe(option('47'));expect(matrix()).toEqual(before);
    key(option('47'),'Enter');expectSelection('47');expectFit('47');expect(document.activeElement).toBe(toggle);expect(panel().hidden).toBe(true);
    toggle.click();key(option('47'),'Escape');expect(document.activeElement).toBe(toggle);expect(panel().hidden).toBe(true);
    button('.pa-reset').click();expect(document.activeElement).toBe(map());expectFit('all');expectSelection('47');
  });

  it('toggles the atlas fullscreen control with corner arrows and an accessible label',()=>{
    mount();const toggle=button('.pa-fullscreen'),sheet=root.querySelector('.pa-sheet')!;
    toggle.click();expect(sheet.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.getAttribute('aria-label')).toBe('退出全螢幕');expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();expect(sheet.classList.contains('is-fullscreen')).toBe(false);
    expect(toggle.getAttribute('aria-label')).toBe('全螢幕');expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.textContent).toBe('');
  });

  it('brings an offscreen keyboard-focused SVG anchor into view without changing selection or navigation',()=>{
    mount('pref=23');pick('47');const before=matrix();const a=root.querySelector<SVGAElement>('.pa-shape-link[data-map-code="01"]')!;
    const href=a.getAttribute('href'),original=a.matches.bind(a);
    // jsdom does not calculate keyboard focus-visible styling for SVG anchors.
    vi.spyOn(a,'matches').mockImplementation(selector=>selector===':focus-visible'||original(selector));
    a.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));
    expect(matrix()).not.toEqual(before);expect(history.state.atlasCamera.scope).toBe('free');expectSelection('47');expect(a.getAttribute('href')).toBe(href);
    const [k,,, ,tx,ty]=matrix(),[x,y]=PREF_GEOMETRY['01'].center;
    expect(x*k+tx).toBeCloseTo(375/2,6);expect(y*k+ty).toBeCloseTo(455/2,6);
  });
});
