// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {fixture} from './fixtures/heritage';
import {HERITAGE_DATA} from '../src/heritage-data';
const state=vi.hoisted(()=>({markers:[] as any[],map:undefined as any,mapOptions:undefined as any,cluster:undefined as any}));
vi.mock('leaflet',()=>({default:{
  DomEvent:{stop:vi.fn()},map:(_element:HTMLElement,options:any)=>{const map={fitBounds:vi.fn(),setView:vi.fn(),getZoom:vi.fn(()=>10),addLayer:vi.fn(),invalidateSize:vi.fn(),remove:vi.fn(),closePopup:vi.fn(),scrollWheelZoom:{enable:vi.fn(),disable:vi.fn()}};state.map=map;state.mapOptions=options;return map;},
  popup:()=>({setLatLng(){return this;},setContent(content:HTMLElement){document.body.append(content);return this;},openOn(){return this;}}),
  tileLayer:()=>({addTo:vi.fn()}),latLng:(lat:number,lon:number)=>[lat,lon],latLngBounds:(points:any)=>points,divIcon:(options:any)=>options,
  marker:(point:any,options:any)=>{const marker={point,options,handlers:{} as Record<string,(event?:any)=>void>,element:document.createElement('div'),on(event:string,fn:()=>void){this.handlers[event]=fn;return this;},getElement(){return this.element;},setZIndexOffset:vi.fn()};state.markers.push(marker);return marker;},
  markerClusterGroup:(options:any)=>{const cluster={options,layers:[] as any[],handlers:{} as Record<string,(event:any)=>void>,on(event:string,fn:(event:any)=>void){this.handlers[event]=fn;return this;},clearLayers(){this.layers=[];},addLayer(marker:any){this.layers.push(marker);},zoomToShowLayer(_marker:any,fn:()=>void){fn();}};state.cluster=cluster;return cluster;},
}}));
vi.mock('leaflet.markercluster',()=>({}));
import {mountHeritage} from '../src/heritage-map';
let root:HTMLElement;
const select=(css:string,value:string)=>{const el=root.querySelector<HTMLSelectElement>(css)!;el.value=value;el.dispatchEvent(new Event('change'));};
beforeEach(()=>{state.markers=[];history.replaceState({},'','/heritage/');root=document.createElement('main');document.body.append(root);});
afterEach(()=>{root.remove();document.querySelectorAll('.wh-cluster-choices').forEach(el=>el.remove());vi.restoreAllMocks();});
describe('nationwide heritage interaction',()=>{
  it('gives every verified component a marker and a list button with cultural/natural distinction',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(root.querySelectorAll('.wh-site-select')).toHaveLength(3);
    expect(root.querySelectorAll('.wh-place-select')).toHaveLength(4);
    expect(state.cluster.layers).toHaveLength(4);
    expect(state.markers.every(m=>m.options.keyboard)).toBe(true);
    state.markers[0].handlers.keydown({originalEvent:{key:'Enter'}});
    expect(root.querySelector('.wh-detail-title')?.textContent).toBeTruthy();
    expect(document.activeElement).not.toBe(root.querySelector('.wh-detail-title'));
    expect(state.markers.some(m=>m.options.icon.className.includes('wh-natural'))).toBe(true);
    expect(state.markers.some(m=>m.options.icon.className.includes('wh-cultural'))).toBe(true);
    expect(root.querySelector('.wh-directory')?.closest('[hidden],details')).toBeNull();
  });
  it('starts with optional filters collapsed, only the two-kind legend, and no empty detail card',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(root.querySelector<HTMLDetailsElement>('.wh-filter-panel')?.open).toBe(false);
    expect(root.querySelector('#wh-map-help')?.textContent).toBe('● 文化遺產 ● 自然遺產');
    expect(root.querySelector<HTMLElement>('.wh-selection')?.hidden).toBe(true);
    expect(root.querySelector('.wh-selection')?.textContent).toBe('');
  });
  it('names only actual clicked cluster members and reveals the same exact marker without duplicate pins',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    const member=state.markers.find(m=>m.options.title.includes('三保松原'))!;
    const count=state.markers.length;
    state.cluster.handlers.clusterclick({layer:{getAllChildMarkers:()=>[member],getLatLng:()=>member.point}});
    const choices=document.querySelectorAll<HTMLButtonElement>('.wh-cluster-choice');
    expect(choices).toHaveLength(1);expect(choices[0].textContent).toBe(member.options.title);
    expect(document.activeElement).toBe(choices[0]);choices[0].click();
    expect(state.markers).toHaveLength(count);expect(state.cluster.layers).toContain(member);
    expect(member.element.classList.contains('is-selected')).toBe(true);
    expect(state.map.setView).not.toHaveBeenCalled();
    expect(state.map.closePopup).toHaveBeenCalled();
    expect(state.cluster.options.disableClusteringAtZoom).toBeUndefined();
    expect(state.cluster.options.zoomToBoundsOnClick).toBe(false);
    expect(new URLSearchParams(location.search).get('pref')).toBe('22');
  });
  it('keeps all 61 real pins and immediately selects each precise Nara component on arrival',()=>{
    for(const id of ['660','870','1757']){
      const site=HERITAGE_DATA.sites.find(site=>site.id===id)!;
      site.places.forEach((place,index)=>{
        mountHeritage(root,new URLSearchParams(`site=${id}&pref=29&place=${index}`),HERITAGE_DATA);
        expect(state.cluster.layers).toHaveLength(61);
        const active=state.cluster.layers.filter((marker:any)=>marker.element.classList.contains('is-selected'));
        expect(active).toHaveLength(1);expect(active[0].point).toEqual([place.lat,place.lon]);
        expect(state.map.setView).toHaveBeenLastCalledWith([place.lat,place.lon],11,{animate:false});
        expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
        expect(new URLSearchParams(location.search).get('place')).toBe(String(index));
      });
    }
  });
  it('pairs every real map pin number with its named component in the side directory',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const rows=Array.from(root.querySelectorAll<HTMLButtonElement>('.wh-place-select'));
    expect(rows).toHaveLength(61);expect(state.cluster.layers).toHaveLength(61);
    const numbers=new Set<string>();
    for(const row of rows){
      const site=HERITAGE_DATA.sites.find(item=>item.id===row.dataset.site)!,index=Number(row.dataset.place),place=site.places[index];
      const marker=state.cluster.layers.find((item:any)=>item.options.title.includes(place.label)&&item.options.title.includes(site.zh));
      const number=row.textContent?.match(/^#\d+/)?.[0];
      expect(number).toBeTruthy();numbers.add(number!);
      expect(marker?.options.title.startsWith(`${number} · ${site.zh} · `)).toBe(true);
      expect(row.textContent).toContain(place.label);
    }
    expect(numbers.size).toBe(61);
  });
  it.each([
    ['1193','知床已登錄陸海域','#22','click',false],
    ['1574','西表島已登錄森林區','#48','Enter',true],
  ] as const)('opens complete natural heritage details for %s on the map, preserving its view',(id,label,number,input,fullscreen)=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const site=HERITAGE_DATA.sites.find(item=>item.id===id)!;
    const marker=state.markers.find(item=>item.options.title.startsWith(number)&&item.options.title.includes(label))!;
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    if(fullscreen)toggle.click();
    const moves=state.map.setView.mock.calls.length;
    if(input==='click')marker.handlers.click();else marker.handlers.keydown({originalEvent:{key:'Enter'}});
    const dialog=root.querySelector<HTMLElement>('.wh-detail-dialog')!,article=dialog.querySelector<HTMLElement>('.wh-detail')!;
    expect(dialog.hidden).toBe(false);expect(frame.contains(dialog)).toBe(true);
    expect(article.dataset.site).toBe(id);expect(article.textContent).toContain(site.officialName);
    expect(article.textContent).toContain(site.summary);expect(article.textContent).toContain(`列入年份：${site.year}`);
    expect(article.querySelectorAll('.wh-place-links li')).toHaveLength(site.places.length);
    expect(article.querySelector<HTMLAnchorElement>('.wh-source')?.href).toBe(site.url);
    expect(state.map.setView).toHaveBeenCalledTimes(moves);expect(frame.classList.contains('is-fullscreen')).toBe(fullscreen);
    expect(document.activeElement).toBe(dialog.querySelector('.wh-dialog-close'));
    dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    expect(dialog.hidden).toBe(true);expect(frame.classList.contains('is-fullscreen')).toBe(fullscreen);
    if(fullscreen)toggle.click();
  });
  it('does not open the new details dialog for cultural markers or cluster choices',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    const cultural=state.markers.find(item=>item.options.title.includes('三保松原'))!;
    cultural.handlers.click();
    expect(root.querySelector<HTMLElement>('.wh-detail-dialog')?.hidden).toBe(true);
    const natural=state.markers.find(item=>item.options.title.includes('屋久島'))!;
    state.cluster.handlers.clusterclick({layer:{getAllChildMarkers:()=>[natural],getLatLng:()=>natural.point}});
    document.querySelector<HTMLButtonElement>('.wh-cluster-choice')!.click();
    expect(root.querySelector<HTMLElement>('.wh-detail-dialog')?.hidden).toBe(true);
  });
  it('keeps Shirakami-Sanchi selectable under both Aomori and Akita without zoom reset',()=>{
    const site=HERITAGE_DATA.sites.find(item=>item.id==='663')!,place=site.places[0];
    for(const code of ['02','05']){
      mountHeritage(root,new URLSearchParams(`site=663&pref=${code}`),HERITAGE_DATA);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain('青森縣／秋田縣');
      select('.wh-pref',code);
      const marker=state.cluster.layers.find((item:any)=>item.options.title.includes('白神山地'))!;
      state.map.getZoom.mockReturnValue(15);const moves=state.map.setView.mock.calls.length;marker.handlers.click();
      expect(state.map.setView).toHaveBeenCalledTimes(moves);
      expect(new URLSearchParams(location.search).get('pref')).toBe(code);
      expect(root.querySelector('.wh-detail .wh-place-links li')?.textContent).toContain('青森縣／秋田縣');
    }
  });
  it('keeps a visitor-chosen high zoom and shows the exact numbered place with its Google Maps link',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    state.map.getZoom.mockReturnValue(15);
    const marker=state.markers.find(m=>m.options.title.includes('三保松原'))!,site=fixture.sites.find(s=>s.id==='1418')!,place=site.places[1];
    marker.handlers.click();
    expect(state.map.setView).not.toHaveBeenCalled();
    const number=marker.options.title.match(/^#\d+/)?.[0];
    expect(number).toBeTruthy();
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${number} · ${site.zh} · ${place.label}`);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`);
    const link=root.querySelector<HTMLAnchorElement>('.wh-google-map')!;
    expect(new URL(link.href).searchParams.get('query')).toBe(`${place.lat},${place.lon}`);
  });
  it('selects a marker without changing the zoom or center, including in fullscreen, and shows its number and name',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    const marker=state.markers.find(m=>m.options.title.includes('三保松原'))!;
    state.map.getZoom.mockReturnValue(15);
    toggle.click();
    const setViews=state.map.setView.mock.calls.length;
    marker.handlers.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(state.map.getZoom()).toBe(15);
    expect(state.map.setView).toHaveBeenCalledTimes(setViews);
    expect(root.querySelector('.wh-marker-readout')?.parentElement).toBe(frame);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(marker.options.title.match(/^#\d+/)?.[0]);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain('三保松原');
    expect(marker.element.classList.contains('is-selected')).toBe(true);
  });
  it('deep-links to Fuji in Shizuoka, retains exact local point/details and filter while changing year order',()=>{
    mountHeritage(root,new URLSearchParams('site=1418&pref=22'),fixture);
    expect(state.map.setView).toHaveBeenLastCalledWith([35,138.5],11,{animate:false});
    expect(root.querySelector('.wh-selected-place')?.textContent).toContain('三保松原');
    expect(root.querySelector('.wh-place-links a[href="/places/22/#world-heritage-1418"]')).not.toBeNull();
    const details=root.querySelector('.wh-detail');const moves=state.map.setView.mock.calls.length;
    const sort=root.querySelector<HTMLSelectElement>('.wh-order')!;sort.focus();select('.wh-order','late');
    expect(root.querySelector('.wh-detail')).toBe(details);expect(state.map.setView.mock.calls.length).toBe(moves);
    expect(root.querySelector('.wh-site-select')?.getAttribute('data-site')).toBe('1418');
    expect(document.activeElement).toBe(sort);
    expect(new URLSearchParams(location.search).get('site')).toBe('1418');expect(new URLSearchParams(location.search).get('pref')).toBe('22');
    select('.wh-pref','22');select('.wh-order','early');
    expect(root.querySelectorAll('.wh-place-select')).toHaveLength(1);expect(root.querySelector('.wh-selected-place')?.textContent).toContain('三保松原');
  });
  it('uses the same detail and focus path for marker and accessible list selection, including coincident points',()=>{
    const coincident={...fixture,sites:[...fixture.sites,{...fixture.sites[2],id:'9999',zh:'同位測試'}]};
    mountHeritage(root,new URLSearchParams(),coincident);
    const marker=state.markers.find(m=>m.options.title.includes('三保松原'))!;marker.handlers.click();
    expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe('1418');
    expect(document.activeElement).not.toBe(root.querySelector('.wh-detail-title'));
    expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe('1418');
    expect(new URLSearchParams(location.search).get('pref')).toBe('22');
    const pick=root.querySelector<HTMLButtonElement>('.wh-place-select[data-site="9999"]')!;pick.focus();pick.click();
    expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe('9999');
    expect(document.activeElement).toBe(root.querySelector('.wh-detail-title'));
    expect(root.querySelectorAll('.wh-place-select[data-site="661"],.wh-place-select[data-site="9999"]')).toHaveLength(2);
    expect(state.cluster.options.spiderfyOnMaxZoom).toBe(false);
  });
  it('filters markers and list together and explicitly shows no-site county rather than assigning a nearby site',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    select('.wh-kind','natural');expect(root.querySelectorAll('.wh-site-select')).toHaveLength(1);expect(state.cluster.layers).toHaveLength(1);
    select('.wh-pref','20');expect(root.querySelectorAll('.wh-place-select')).toHaveLength(0);expect(state.cluster.layers).toHaveLength(0);
    expect(root.querySelector('.wh-empty')?.textContent).toContain('沒有已列入名錄');
    mountHeritage(root,new URLSearchParams('site=1418&pref=20'),fixture);
    expect(root.querySelector('.wh-detail')).toBeNull();expect(new URLSearchParams(location.search).has('site')).toBe(false);
  });
  it('handles empty data and disposes the original map on remount',()=>{
    mountHeritage(root,new URLSearchParams(),{asOf:'',sites:[]});const original=state.map;
    expect(root.querySelector('.wh-empty')?.textContent).toBe('世界遺產資料準備中。');
    mountHeritage(root,new URLSearchParams(),fixture);expect(original.remove).toHaveBeenCalledOnce();
  });
  it('expands the existing interactive map and restores it without resetting points or view',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,mapElement=root.querySelector('.wh-map');
    const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!,markers=[...state.cluster.layers];
    const moves=state.map.fitBounds.mock.calls.length;
    toggle.focus();toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.textContent?.trim()).toBe('');expect(toggle.getAttribute('aria-label')).toBe('退出全螢幕');expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.querySelectorAll('svg')).toHaveLength(2);
    expect(toggle.getAttribute('aria-controls')).toBe(mapElement?.id);
    expect(state.map.invalidateSize).toHaveBeenCalledWith({pan:true});
    expect(state.mapOptions).toMatchObject({scrollWheelZoom:true,minZoom:4,maxZoom:18});
    expect(state.map.scrollWheelZoom.disable).not.toHaveBeenCalled();
    expect(root.querySelector('.wh-filter-panel')?.hasAttribute('inert')).toBe(true);
    toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(false);expect(toggle.textContent?.trim()).toBe('');expect(toggle.getAttribute('aria-label')).toBe('全螢幕');
    expect(toggle.querySelectorAll('svg')).toHaveLength(2);
    expect(root.querySelector('.wh-map')).toBe(mapElement);expect(state.cluster.layers).toEqual(markers);
    expect(state.map.fitBounds).toHaveBeenCalledTimes(moves);expect(state.map.setView).not.toHaveBeenCalled();
    expect(state.map.scrollWheelZoom.disable).not.toHaveBeenCalled();
    expect(root.querySelector('.wh-filter-panel')?.hasAttribute('inert')).toBe(false);
    expect(document.body.style.overflow).toBe('');expect(document.activeElement).toBe(toggle);
  });
  describe('fullscreen place selection regression',()=>{
    let descriptors:(PropertyDescriptor|undefined)[],scroll:ReturnType<typeof vi.fn>;
    let revealed:{target:HTMLElement,native:Element|null|undefined,isolated:Element|null,active:Element|null,position:string}[];
    const properties:[[object,string],[object,string],[object,string]]=[[HTMLElement.prototype,'scrollIntoView'],[document,'fullscreenElement'],[document,'exitFullscreen']];
    beforeEach(()=>{
      descriptors=properties.map(([target,key])=>Object.getOwnPropertyDescriptor(target,key));
      vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);revealed=[];
      scroll=vi.fn(function(this:HTMLElement){revealed.push({target:this,native:document.fullscreenElement,isolated:this.closest('[inert],[aria-hidden="true"],.pa-fullscreen-hidden'),active:document.activeElement,position:document.body.style.position});});
      Object.defineProperty(HTMLElement.prototype,'scrollIntoView',{value:scroll,configurable:true});
    });
    afterEach(()=>{
      const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen');
      if(toggle?.getAttribute('aria-pressed')==='true')toggle.click();
      properties.forEach(([target,key],index)=>{if(descriptors[index])Object.defineProperty(target,key,descriptors[index]);else Reflect.deleteProperty(target,key);});
    });
    function expectChosen(site:typeof fixture.sites[number],place:typeof site.places[number],moves:number){
      const heading=root.querySelector<HTMLElement>('.wh-detail-title')!,frame=root.querySelector<HTMLElement>('.wh-map-frame')!;
      expect(frame.classList.contains('is-fullscreen')).toBe(true);
      expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('true');
      expect(document.body.style.position).toBe('fixed');
      expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(true);
      expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe(site.id);expect(heading.textContent).toBe(site.zh);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
      expect(new URLSearchParams(location.search).get('site')).toBe(site.id);expect(new URLSearchParams(location.search).get('pref')).toBe(place.code);
      expect(state.map.setView).toHaveBeenCalledTimes(moves);
      expect(state.cluster.layers.filter((marker:any)=>marker.element.classList.contains('is-selected')).map((marker:any)=>marker.point)).toEqual([[place.lat,place.lon]]);
      expect(document.activeElement).not.toBe(heading);expect(scroll).not.toHaveBeenCalled();expect(revealed).toEqual([]);
      expect(root.querySelector('.wh-marker-readout')?.parentElement).toBe(frame);
      expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${site.zh} · ${place.label}`);
    }
    it.each([
      ['668',0,'click'],['668',0,'Enter'],['1418',1,'click'],['1418',1,'Enter'],
    ] as const)('keeps fullscreen while selecting site %s place %s on marker %s',(id,index,input)=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const site=fixture.sites.find(site=>site.id===id)!,place=site.places[index];
      const marker=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      toggle.click();expect(document.body.style.position).toBe('fixed');expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(true);
      state.map.getZoom.mockReturnValue(15);const moves=state.map.setView.mock.calls.length;
      if(input==='click')marker.handlers.click();else marker.handlers.keydown({originalEvent:{key:'Enter'}});
      expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(document.body.style.position).toBe('fixed');expect(state.map.setView).toHaveBeenCalledTimes(moves);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
      expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${site.zh} · ${place.label}`);
    });
    it.each(['668','1418'])('keeps zoom and cluster clicks fullscreen until choosing actual site %s',id=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const site=fixture.sites.find(site=>site.id===id)!,place=site.places.at(-1)!;
      const member=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      const other=state.markers.find(marker=>marker!==member)!;
      const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      // Leaflet owns zoom controls; their click changes the mock map, never chooses a site.
      const zoom=document.createElement('button');zoom.className='leaflet-control-zoom-in';zoom.type='button';
      zoom.addEventListener('click',()=>state.map.setView(member.point,12,{animate:false}));frame.querySelector('.wh-map')!.append(zoom);
      toggle.click();zoom.click();expect(state.map.setView).toHaveBeenLastCalledWith(member.point,12,{animate:false});
      const moves=state.map.setView.mock.calls.length;
      expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(document.body.style.position).toBe('fixed');
      state.cluster.handlers.clusterclick({layer:{getAllChildMarkers:()=>[other,member],getLatLng:()=>member.point}});
      expect(document.querySelectorAll('.wh-cluster-choice')).toHaveLength(2);expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(root.querySelector('.wh-detail')).toBeNull();expect(scroll).not.toHaveBeenCalled();
      document.querySelector<HTMLButtonElement>(`.wh-cluster-choice[data-site="${id}"][data-place="${site.places.indexOf(place)}"]`)!.click();
      expectChosen(site,place,moves);expect(state.map.closePopup).toHaveBeenCalled();
    });
    it('keeps native fullscreen active after selecting a marker without waiting for exit',async()=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      const site=fixture.sites.find(site=>site.id==='1418')!,place=site.places[1];
      const marker=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      let native:Element|null=null;
      Object.defineProperty(document,'fullscreenElement',{get:()=>native,configurable:true});
      const exit=vi.fn();Object.defineProperty(document,'exitFullscreen',{value:exit,configurable:true});
      Object.defineProperty(frame,'requestFullscreen',{value:vi.fn(async()=>{native=frame;document.dispatchEvent(new Event('fullscreenchange'));}),configurable:true});
      try{
        toggle.click();await Promise.resolve();
        marker.handlers.click();
        expect(exit).not.toHaveBeenCalled();expect(document.fullscreenElement).toBe(frame);
        expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(true);
        expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${site.zh} · ${place.label}`);
        expect(scroll).not.toHaveBeenCalled();
      }finally{
        native=null;document.dispatchEvent(new Event('fullscreenchange'));await Promise.resolve();
      }
    });
  });
  it('exits with Escape and restores the page scroll styles',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    toggle.click();expect(document.body.style.position).toBe('fixed');
    toggle.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(document.body.style.position).toBe('');expect(state.map.scrollWheelZoom.disable).not.toHaveBeenCalled();
  });
  it('keeps full-viewport mode when the browser rejects native fullscreen',async()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    const request=vi.fn(()=>Promise.reject(Error('unsupported')));
    Object.defineProperty(frame,'requestFullscreen',{value:request,configurable:true});
    toggle.click();await Promise.resolve();await Promise.resolve();
    expect(request).toHaveBeenCalledOnce();expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');toggle.click();
    expect(document.body.style.overflow).toBe('');
  });
  it('cleans up an expanded map when the heritage page is mounted again',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!,original=state.map;
    toggle.click();mountHeritage(root,new URLSearchParams(),fixture);
    expect(original.remove).toHaveBeenCalledOnce();expect(document.body.style.overflow).toBe('');
    expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('false');
    toggle.click();expect(document.body.style.position).toBe('');
  });
});
