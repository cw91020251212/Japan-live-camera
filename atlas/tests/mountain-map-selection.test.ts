// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {JAPAN_100_MOUNTAINS} from '../src/mountain-data';

const state=vi.hoisted(()=>({map:undefined as any,mapOptions:undefined as any,tileLayers:[] as any[],markers:[] as any[],cluster:undefined as any,zoom:13}));
vi.mock('leaflet',()=>({default:{
  map:(_element:HTMLElement,options:any)=>{
    const map={attributionControl:{setPrefix:vi.fn()},handlers:{} as Record<string,()=>void>,
      createPane:vi.fn(),getPane:()=>({style:{}}),addLayer:vi.fn(),fitBounds:vi.fn(),setView:vi.fn(),getContainer:()=>document.querySelector('.mt-map') as HTMLElement,
      getZoom:()=>state.zoom,on(event:string,handler:()=>void){this.handlers[event]=handler;return this;},
      invalidateSize:vi.fn(),remove:vi.fn()};
    state.map=map;state.mapOptions=options;return map;
  },
  tileLayer:(url:string,options:any)=>{state.tileLayers.push({url,options});return {addTo:vi.fn()};},latLng:(lat:number,lon:number)=>[lat,lon],latLngBounds:(points:any)=>points,
  divIcon:(options:any)=>options,
  marker:(point:any,options:any)=>{
    const element=document.createElement('div');element.innerHTML=options.icon.html;
    const marker={point,options,handlers:{} as Record<string,()=>void>,element,popupOptions:undefined as any,
      on(event:string,handler:()=>void){this.handlers[event]=handler;return this;},
      bindTooltip:vi.fn(function(this:any){return this;}),
      bindPopup:vi.fn(function(this:any,_content:string,popupOptions:any){this.popupOptions=popupOptions;return this;}),
      getElement(){return this.element;},setZIndexOffset:vi.fn(),openTooltip:vi.fn(),closeTooltip:vi.fn(),openPopup:vi.fn()};
    state.markers.push(marker);return marker;
  },
  markerClusterGroup:(options:any)=>{
    const cluster={options,layers:[] as any[],handlers:{} as Record<string,(event:any)=>void>,
      on(event:string,handler:(event:any)=>void){this.handlers[event]=handler;return this;},
      clearLayers(){this.layers=[];},addLayer(marker:any){this.layers.push(marker);},getVisibleParent(marker:any){return marker;}};
    state.cluster=cluster;return cluster;
  },
}}));
vi.mock('leaflet.markercluster',()=>({}));
import {mountJapaneseMountains} from '../src/mountain-map';

const fuji=JAPAN_100_MOUNTAINS.find(mountain=>mountain.name==='富士山')!;
let root:HTMLElement;
let scrolled:HTMLElement[];
let previousMatchMedia:PropertyDescriptor|undefined;
let previousScrollIntoView:PropertyDescriptor|undefined;

beforeEach(()=>{
  state.markers=[];state.tileLayers=[];state.mapOptions=undefined;state.zoom=13;history.replaceState({},'','/atlas/mountains/');
  root=document.createElement('main');document.body.append(root);scrolled=[];
  previousMatchMedia=Object.getOwnPropertyDescriptor(window,'matchMedia');
  Object.defineProperty(window,'matchMedia',{configurable:true,value:vi.fn(()=>({matches:true,addEventListener:vi.fn(),removeEventListener:vi.fn()}))});
  previousScrollIntoView=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'scrollIntoView');
  Object.defineProperty(HTMLElement.prototype,'scrollIntoView',{configurable:true,value:vi.fn(function(this:HTMLElement){scrolled.push(this);})});
});
afterEach(()=>{
  root.remove();
  if(previousMatchMedia)Object.defineProperty(window,'matchMedia',previousMatchMedia);else Reflect.deleteProperty(window,'matchMedia');
  if(previousScrollIntoView)Object.defineProperty(HTMLElement.prototype,'scrollIntoView',previousScrollIntoView);else Reflect.deleteProperty(HTMLElement.prototype,'scrollIntoView');
  vi.restoreAllMocks();
});

function expectFullCardAndUnchangedMap(){
  const detail=root.querySelector<HTMLElement>('.mt-detail')!;
  expect(detail.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
  expect(detail.querySelector('.mt-elevation')?.textContent).toContain('3,776');
  expect(detail.querySelector('.mt-coordinate')).not.toBeNull();
  expect(detail.querySelector('.mt-actions a')).not.toBeNull();
  expect(detail.querySelector('.mt-video')).not.toBeNull();
  expect(state.map.setView).not.toHaveBeenCalled();
  expect(state.map.fitBounds).not.toHaveBeenCalled();
  expect(root.querySelector('.mt-note')?.textContent).not.toContain('對稱水滴標記');
  expect(root.querySelector('.mt-note .mt-legend-dot')).toBeNull();
  expect(scrolled.at(-1)).toBe(detail);
}

describe('日本百名山清單選峰',()=>{
  it('以四分之一級縮放保留手機中間倍率，並在最低倍率顯示彩色底圖',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    expect(state.mapOptions).toMatchObject({scrollWheelZoom:true,minZoom:4,maxZoom:17,zoomControl:true,zoomSnap:0.25,zoomDelta:0.25});
    expect(state.tileLayers.find(layer=>layer.url.includes('/std/'))).toMatchObject({
      url:'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
      options:{pane:'mt-base-pane',minZoom:4,maxZoom:5,maxNativeZoom:4},
    });
    expect(state.tileLayers.find(layer=>layer.url.includes('/relief/'))?.options).toMatchObject({pane:'mt-relief-pane',minZoom:5,maxNativeZoom:15});
    expect(state.map.fitBounds).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({maxZoom:5,animate:false}));
  });

  it('搜尋面板預設收合，搜尋送出後收合並保留目前選峰',()=>{
    const other=JAPAN_100_MOUNTAINS.find(mountain=>mountain.id!==fuji.id)!;
    mountJapaneseMountains(root,new URLSearchParams(`mount=${fuji.id}`),[fuji,other]);
    const settings=root.querySelector<HTMLDetailsElement>('.mt-settings')!;
    const summary=settings.querySelector<HTMLElement>('summary')!;
    const search=root.querySelector<HTMLInputElement>('.mt-search')!;
    const form=root.querySelector<HTMLFormElement>('.mt-controls')!;
    expect(settings.open).toBe(false);
    summary.click();
    expect(settings.open).toBe(true);
    search.value=other.region;
    search.dispatchEvent(new Event('input',{bubbles:true}));
    expect(settings.open).toBe(true);
    expect(root.querySelectorAll('.mt-list-item')).toHaveLength(1);
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    expect(settings.open).toBe(false);
    expect(document.activeElement).toBe(summary);
    expect(search.value).toBe(other.region);
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    expect(new URL(location.href).searchParams.get('mount')).toBe(fuji.id);
    expect(new URL(location.href).searchParams.get('q')).toBe(other.region);
  });

  it('區域、排序及重設套用後收合面板並保留所選山峰',()=>{
    const other=JAPAN_100_MOUNTAINS.find(mountain=>mountain.id!==fuji.id)!;
    mountJapaneseMountains(root,new URLSearchParams(`mount=${fuji.id}`),[fuji,other]);
    const settings=root.querySelector<HTMLDetailsElement>('.mt-settings')!;
    const summary=settings.querySelector<HTMLElement>('summary')!;
    const area=root.querySelector<HTMLSelectElement>('.mt-area')!;
    const sort=root.querySelector<HTMLSelectElement>('.mt-sort')!;
    const search=root.querySelector<HTMLInputElement>('.mt-search')!;
    settings.open=true;area.value=other.region;area.dispatchEvent(new Event('change',{bubbles:true}));
    expect(settings.open).toBe(false);
    expect(document.activeElement).toBe(summary);
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    settings.open=true;sort.value='high';sort.dispatchEvent(new Event('change',{bubbles:true}));
    expect(settings.open).toBe(false);
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    settings.open=true;search.value='不存在的山';search.dispatchEvent(new Event('input',{bubbles:true}));
    root.querySelector<HTMLButtonElement>('.mt-reset')!.click();
    expect(settings.open).toBe(false);
    expect(document.activeElement).toBe(summary);
    expect(search.value).toBe('');
    expect(area.value).toBe('全部區域');
    expect(sort.value).toBe('name');
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
  });

  it.each(['地圖內山名選單','下方山峰目錄'])('手機從%s選取時直接顯示完整資料卡並保留地圖視野',source=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.map.fitBounds.mockClear();state.map.setView.mockClear();scrolled=[];
    if(source==='地圖內山名選單'){
      root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!.click();
      root.querySelector<HTMLButtonElement>(`[data-mount-id="${fuji.id}"]`)!.click();
    }else root.querySelector<HTMLButtonElement>('.mt-list-item')!.click();
    expectFullCardAndUnchangedMap();
    expect(state.markers[0].openPopup).not.toHaveBeenCalled();
    expect(scrolled).toContain(root.querySelector('.mt-detail'));
  });

  it('點地圖標記時不再把縮放重設為固定比例，popup 不會自動平移地圖',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.map.fitBounds.mockClear();state.map.setView.mockClear();scrolled=[];
    state.markers[0].handlers.click();
    expect(state.map.setView).not.toHaveBeenCalled();
    expect(state.markers[0].popupOptions).toMatchObject({autoPan:false});
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
  });
  it('將精確山名嵌在對應圖釘內，並於縮放及平移後重算標籤',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    expect(state.markers[0].options.icon.html).toContain('class="mt-mountain-label" aria-hidden="true">富士山</span>');
    expect(state.markers[0].bindTooltip).not.toHaveBeenCalled();
    expect(state.map.handlers).toHaveProperty('zoomend');
    expect(state.map.handlers).toHaveProperty('moveend');
  });
});
