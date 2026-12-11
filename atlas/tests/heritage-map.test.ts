// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {fixture} from './fixtures/heritage';
import {HERITAGE_DATA} from '../src/heritage-data';
const state=vi.hoisted(()=>({markers:[] as any[],map:undefined as any,cluster:undefined as any}));
vi.mock('leaflet',()=>({default:{
  DomEvent:{stop:vi.fn()},map:()=>{const map={fitBounds:vi.fn(),setView:vi.fn(),addLayer:vi.fn(),invalidateSize:vi.fn(),remove:vi.fn(),closePopup:vi.fn(),scrollWheelZoom:{enable:vi.fn(),disable:vi.fn()}};state.map=map;return map;},
  popup:()=>({setLatLng(){return this;},setContent(content:HTMLElement){document.body.append(content);return this;},openOn(){return this;}}),
  tileLayer:()=>({addTo:vi.fn()}),latLng:(lat:number,lon:number)=>[lat,lon],latLngBounds:(points:any)=>points,divIcon:(options:any)=>options,
  marker:(point:any,options:any)=>{const marker={point,options,handlers:{} as Record<string,(event?:any)=>void>,element:document.createElement('div'),on(event:string,fn:()=>void){this.handlers[event]=fn;return this;},getElement(){return this.element;},setZIndexOffset:vi.fn()};state.markers.push(marker);return marker;},
  markerClusterGroup:(options:any)=>{const cluster={options,layers:[] as any[],handlers:{} as Record<string,(event:any)=>void>,on(event:string,fn:(event:any)=>void){this.handlers[event]=fn;return this;},clearLayers(){this.layers=[];},addLayer(marker:any){this.layers.push(marker);},zoomToShowLayer(_marker:any,fn:()=>void){fn();}};state.cluster=cluster;return cluster;},
}}));
vi.mock('leaflet.markercluster',()=>({}));
import {mountHeritage} from '../src/heritage-map';
let root:HTMLElement;
const select=(css:string,value:string)=>{const el=root.querySelector<HTMLSelectElement>(css)!;el.value=value;el.dispatchEvent(new Event('change'));};
beforeEach(()=>{localStorage.clear();state.markers=[];history.replaceState({},'','/heritage/');root=document.createElement('main');document.body.append(root);});
afterEach(()=>{root.remove();document.querySelectorAll('.wh-cluster-choices').forEach(el=>el.remove());vi.restoreAllMocks();});
describe('nationwide heritage interaction',()=>{
  it('marks selected heritage as read and follows the next unread item',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(root.querySelector('.wh-read-progress')?.textContent).toBe('已看 0 / 3 項');
    root.querySelector<HTMLButtonElement>('.wh-next-unread')!.click();
    expect(root.querySelector('.wh-read-progress')?.textContent).toBe('已看 1 / 3 項');
    expect(root.querySelector('.wh-list-item.is-read .wh-visit-status')?.textContent).toBe('已看');
    expect(root.querySelector('.wh-detail-title')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.wh-next-unread')!.click();
    expect(root.querySelector('.wh-read-progress')?.textContent).toBe('已看 2 / 3 項');
  });
  it('gives every verified component a marker and a list button with cultural/natural distinction',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(root.querySelectorAll('.wh-site-select')).toHaveLength(3);
    expect(root.querySelectorAll('.wh-place-select')).toHaveLength(4);
    expect(state.cluster.layers).toHaveLength(4);
    expect(state.markers.every(m=>m.options.keyboard)).toBe(true);
    state.markers[0].handlers.keydown({originalEvent:{key:'Enter'}});
    expect(document.activeElement).toBe(root.querySelector('.wh-detail-title'));
    expect(state.markers.some(m=>m.options.icon.className.includes('wh-natural'))).toBe(true);
    expect(state.markers.some(m=>m.options.icon.className.includes('wh-cultural'))).toBe(true);
    expect(root.querySelector('.wh-directory')?.closest('[hidden],details')).toBeNull();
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
    expect(state.map.setView).toHaveBeenLastCalledWith(member.point,11,{animate:false});
    expect(state.map.closePopup).toHaveBeenCalled();
    expect(state.cluster.options.disableClusteringAtZoom).toBe(11);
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
    expect(document.activeElement).toBe(root.querySelector('.wh-detail-title'));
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
    expect(state.map.scrollWheelZoom.enable).toHaveBeenCalledOnce();
    expect(root.querySelector('.wh-controls')?.hasAttribute('inert')).toBe(true);
    toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(false);expect(toggle.textContent?.trim()).toBe('');expect(toggle.getAttribute('aria-label')).toBe('全螢幕');
    expect(toggle.querySelectorAll('svg')).toHaveLength(2);
    expect(root.querySelector('.wh-map')).toBe(mapElement);expect(state.cluster.layers).toEqual(markers);
    expect(state.map.fitBounds).toHaveBeenCalledTimes(moves);expect(state.map.setView).not.toHaveBeenCalled();
    expect(state.map.scrollWheelZoom.disable).toHaveBeenCalledOnce();
    expect(root.querySelector('.wh-controls')?.hasAttribute('inert')).toBe(false);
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
    function expectChosen(site:typeof fixture.sites[number],place:typeof site.places[number]){
      const selection=root.querySelector<HTMLElement>('.wh-selection')!,heading=root.querySelector<HTMLElement>('.wh-detail-title')!;
      expect(root.querySelector('.wh-map-frame')?.classList.contains('is-fullscreen')).toBe(false);
      expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('false');
      expect(document.body.style.position).toBe('');expect(document.body.style.overflow).toBe('');expect(document.documentElement.style.overflow).toBe('');
      expect(root.querySelectorAll('[inert],[aria-hidden="true"].pa-fullscreen-hidden,.pa-fullscreen-hidden')).toHaveLength(0);
      expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe(site.id);expect(heading.textContent).toBe(site.zh);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
      expect(new URLSearchParams(location.search).get('site')).toBe(site.id);expect(new URLSearchParams(location.search).get('pref')).toBe(place.code);
      expect(state.map.setView).toHaveBeenLastCalledWith([place.lat,place.lon],11,{animate:false});
      expect(state.cluster.layers.filter((marker:any)=>marker.element.classList.contains('is-selected')).map((marker:any)=>marker.point)).toEqual([[place.lat,place.lon]]);
      expect(document.activeElement).toBe(heading);expect(scroll.mock.contexts).toEqual([selection]);expect(scroll).toHaveBeenCalledWith({block:'start'});
      expect(revealed).toEqual([{target:selection,native:document.fullscreenElement,isolated:null,active:heading,position:''}]);
    }
    it.each([
      ['668',0,'click'],['668',0,'Enter'],['1418',1,'click'],['1418',1,'Enter'],
    ] as const)('exits fallback fullscreen and reveals site %s place %s on marker %s',(id,index,input)=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const site=fixture.sites.find(site=>site.id===id)!,place=site.places[index];
      const marker=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      toggle.click();expect(document.body.style.position).toBe('fixed');expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(true);
      if(input==='click')marker.handlers.click();else marker.handlers.keydown({originalEvent:{key:'Enter'}});
      expectChosen(site,place);expect(state.map.scrollWheelZoom.disable).toHaveBeenCalledOnce();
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
      expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(document.body.style.position).toBe('fixed');
      state.cluster.handlers.clusterclick({layer:{getAllChildMarkers:()=>[other,member],getLatLng:()=>member.point}});
      expect(document.querySelectorAll('.wh-cluster-choice')).toHaveLength(2);expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(root.querySelector('.wh-detail')).toBeNull();expect(scroll).not.toHaveBeenCalled();
      document.querySelector<HTMLButtonElement>(`.wh-cluster-choice[data-site="${id}"][data-place="${site.places.indexOf(place)}"]`)!.click();
      expectChosen(site,place);expect(state.map.closePopup).toHaveBeenCalled();
    });
    it('waits for asynchronous native exit before focusing and scrolling the visible detail',async()=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      const site=fixture.sites.find(site=>site.id==='1418')!,place=site.places[1];
      const marker=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      let native:Element|null=null,finishExit!:()=>void;
      const ending=new Promise<void>(resolve=>{finishExit=resolve;});
      Object.defineProperty(document,'fullscreenElement',{get:()=>native,configurable:true});
      const exit=vi.fn(()=>ending);Object.defineProperty(document,'exitFullscreen',{value:exit,configurable:true});
      Object.defineProperty(frame,'requestFullscreen',{value:vi.fn(async()=>{native=frame;document.dispatchEvent(new Event('fullscreenchange'));}),configurable:true});
      const focus=vi.spyOn(HTMLElement.prototype,'focus'),order:string[]=[];
      const onFocus=(event:FocusEvent)=>{if((event.target as HTMLElement).matches('.wh-detail-title'))order.push('focus');};
      root.addEventListener('focusin',onFocus);
      scroll.mockImplementation(function(this:HTMLElement){order.push('scroll');revealed.push({target:this,native:document.fullscreenElement,isolated:this.closest('[inert],[aria-hidden="true"],.pa-fullscreen-hidden'),active:document.activeElement,position:document.body.style.position});});
      try{
        toggle.click();await Promise.resolve();focus.mockClear();
        marker.handlers.click();
        const heading=root.querySelector<HTMLElement>('.wh-detail-title')!;
        expect(exit).toHaveBeenCalledOnce();expect(document.fullscreenElement).toBe(frame);
        expect(frame.classList.contains('is-fullscreen')).toBe(false);expect(document.body.style.position).toBe('');expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(false);
        expect(focus.mock.contexts).not.toContain(heading);expect(scroll).not.toHaveBeenCalled();
        finishExit();await Promise.resolve();await Promise.resolve();
        expect(document.fullscreenElement).toBe(frame);expect(focus.mock.contexts).not.toContain(heading);expect(scroll).not.toHaveBeenCalled();
        native=null;order.push('fullscreenchange');document.dispatchEvent(new Event('fullscreenchange'));await Promise.resolve();
        expectChosen(site,place);expect(focus.mock.contexts.filter(target=>target===heading)).toHaveLength(1);
        expect(order).toEqual(['fullscreenchange','focus','scroll']);expect(revealed[0].native).toBeNull();
      }finally{
        native=null;document.dispatchEvent(new Event('fullscreenchange'));finishExit();await Promise.resolve();
        root.removeEventListener('focusin',onFocus);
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
    expect(document.body.style.position).toBe('');expect(state.map.scrollWheelZoom.disable).toHaveBeenCalledOnce();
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
