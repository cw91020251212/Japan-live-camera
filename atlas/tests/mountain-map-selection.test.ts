// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {JAPAN_100_MOUNTAINS} from '../src/mountain-data';
import {mountainNumber} from '../src/mountain-map-labels';
import {bindPhotoLightbox} from '../src/photo-lightbox';

const state=vi.hoisted(()=>({map:undefined as any,mapOptions:undefined as any,tileLayers:[] as any[],markers:[] as any[],locationMarkers:[] as any[],markerLayer:undefined as any,zoom:13}));
vi.mock('../src/mountain-photos.json',()=>({default:{m001:{src:'photos/mountains/m001.webp',alt:'山 <景色>',caption:'日本語の景色 & caption',author:'A <B>',sourceUrl:'https://example.org/?a=1&b=2',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',modification:'尺寸縮小、格式轉換'},m018:{src:'photos/mountains/m018.jpg',alt:'刈田岳望向熊野岳',caption:'熊野岳與御釜火口湖',author:'Redsugar',sourceUrl:'https://www.pakutaso.com/20210612180post-35449.html',license:'PAKUTASO 使用條款',licenseUrl:'https://www.pakutaso.com/userpolicy.html',modification:'沒有修改'},m041:{src:'photos/mountains/m041.webp',alt:'由西南面本白根山展望所望向本白根山山頂，左側凸起係最高點。',caption:'草津白根山入面嘅本白根山山頂；左側凸起係最高點，前面係火山口窪地。',author:'Ys-energy',sourceUrl:'https://commons.wikimedia.org/wiki/File:Mount_Motoshirane_2010-03-14.jpg',license:'Public domain (author release; PD-self)',licenseUrl:'',modification:'縮細至 1600 × 1067，並轉為 WebP 格式'},m049:{src:'photos/mountains/m049.webp',alt:'由黑部平望出去嘅立山景色',caption:'從黑部平眺望立山',author:'Alpsdake',sourceUrl:'https://commons.wikimedia.org/wiki/File:Tateyama_from_Kurobedaira_1994-10-9.jpg',license:'Public domain (author dedication)'},m092:{src:'photos/mountains/m092.webp',alt:'隔住夏日花田遠眺大山',caption:'夏天喺鳥取花迴廊花田遠眺大山',author:'Hiroaki Kaneko',sourceUrl:'https://commons.wikimedia.org/wiki/File:%E9%81%A5%E3%81%8B%E8%87%A8%E3%82%80%E5%A4%A7%E5%B1%B1_(Tottori_Hanakairo_Flower_Park_in_summer)_15_Jul,_2012_-_panoramio.jpg',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',modification:'縮細至 1600 × 1200，並轉為 WebP 格式'}}}));
vi.mock('leaflet',()=>({default:{
  map:(_element:HTMLElement,options:any)=>{
    const panes=new Map<string,HTMLElement>();
    const map={attributionControl:{setPrefix:vi.fn()},handlers:{} as Record<string,()=>void>,
      createPane(name:string){const pane=document.createElement('div');panes.set(name,pane);return pane;},getPane(name:string){return panes.get(name);},addLayer:vi.fn(),fitBounds:vi.fn(),setView:vi.fn(),closePopup:vi.fn(),getCenter:()=>({lat:35,lng:138}),getContainer:()=>document.querySelector('.mt-map') as HTMLElement,
      getZoom:()=>state.zoom,on(event:string,handler:()=>void){this.handlers[event]=handler;return this;},
      stop:vi.fn(),invalidateSize:vi.fn(),remove:vi.fn()};
    state.map=map;state.mapOptions=options;return map;
  },
  tileLayer:(url:string,options:any)=>{state.tileLayers.push({url,options});return {addTo:vi.fn()};},latLng:(lat:number,lon:number)=>[lat,lon],latLngBounds:(points:any)=>points,
  layerGroup:()=>{const layer={layers:[] as any[],clearLayers(){this.layers=[];},addLayer(marker:any){this.layers.push(marker);return this;},addTo(map:any){map.addLayer(this);return this;}};state.markerLayer=layer;return layer;},
  divIcon:(options:any)=>options,
  circleMarker:(point:any,options:any)=>{const marker={point,options,remove:vi.fn(),bringToFront:vi.fn(),bindTooltip:vi.fn(),addTo:vi.fn(function(this:any){return this;})};state.locationMarkers.push(marker);return marker;},
  marker:(point:any,options:any)=>{
    const element=document.createElement('div');element.innerHTML=options.icon.html;
    const marker={point,options,handlers:{} as Record<string,(event?:any)=>void>,element,popupOptions:undefined as any,popupContent:'',popupElement:undefined as HTMLElement|undefined,
      on(event:string,handler:()=>void){this.handlers[event]=handler;return this;},
      bindTooltip:vi.fn(function(this:any){return this;}),
      bindPopup:vi.fn(function(this:any,content:string,popupOptions:any){this.popupContent=content;this.popupOptions=popupOptions;return this;}),
      getElement(){return this.element;},setZIndexOffset:vi.fn(),openTooltip:vi.fn(),closeTooltip:vi.fn(),openPopup:vi.fn(function(this:any){this.popupElement=document.createElement('div');this.popupElement.innerHTML=this.popupContent;document.querySelector('.mt-map')?.append(this.popupElement);return this;})};
    state.markers.push(marker);return marker;
  },
} }));
import {mountJapaneseMountains} from '../src/mountain-map';

const fuji=JAPAN_100_MOUNTAINS.find(mountain=>mountain.name==='富士山')!;
const research=(description:string)=>({description,routes:[],huts:[],highlights:[],visitorStats:null,sources:[],photos:[{src:'photos/mountains/research/m001-01.webp',alt:'實景相片',caption:'高山景色',author:'Japanexperterna.se',originalTitle:'Photo source',sourceUrl:'https://example.org/source',license:'CC BY-SA 3.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/3.0/',modification:'縮圖轉檔'}]});
let root:HTMLElement;
let scrolled:HTMLElement[];
let previousMatchMedia:PropertyDescriptor|undefined;
let previousScrollIntoView:PropertyDescriptor|undefined;

beforeEach(()=>{
  state.markers=[];state.locationMarkers=[];state.tileLayers=[];state.mapOptions=undefined;state.zoom=13;history.replaceState({},'','/atlas/mountains/');
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,status:200,json:async()=>research('山岳資料')}));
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
  vi.unstubAllGlobals();
});

function expectFullCardAndLocatedMap(){
  const detail=root.querySelector<HTMLElement>('.mt-detail')!;
  expect(detail.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
  expect(detail.querySelector('.mt-elevation')?.textContent).toContain('3,776');
  expect(detail.querySelector('.mt-coordinate')).not.toBeNull();
  expect(detail.querySelector('.mt-actions a')).not.toBeNull();
  expect(detail.querySelector('.mt-video')).not.toBeNull();
  expect(state.map.setView).toHaveBeenCalledWith([fuji.latitude,fuji.longitude],13,{animate:false});
  expect(state.map.fitBounds).not.toHaveBeenCalled();
  expect(root.querySelector('.mt-note')?.textContent).not.toContain('對稱水滴標記');
  expect(root.querySelector('.mt-note .mt-legend-dot')).toBeNull();
  expect(scrolled.at(-1)).toBe(root.querySelector('.mt-map-frame'));
}
const flushDialogReturn=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));

describe('日本百名山清單選峰',()=>{
  it('以四分之一級縮放保留手機中間倍率，並在最低倍率開始保持彩色底圖',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    expect(state.mapOptions).toMatchObject({scrollWheelZoom:true,minZoom:3,maxZoom:17,zoomControl:true,zoomSnap:0.25,zoomDelta:0.25});
    expect(state.tileLayers.find(layer=>layer.url.includes('/std/'))).toMatchObject({
      url:'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
      options:{pane:'mt-base-pane',minZoom:3,minNativeZoom:4,maxZoom:5,maxNativeZoom:4},
    });
    expect(state.tileLayers.find(layer=>layer.url.includes('/relief/'))?.options).toMatchObject({pane:'mt-relief-pane',minZoom:5,minNativeZoom:5,maxZoom:17,maxNativeZoom:15});
    expect(state.map.fitBounds).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({maxZoom:5,animate:false}));
  });

  it('以無長文字圖示開啟底圖選單，並保留每個選項的可讀名稱',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    const control=root.querySelector<HTMLElement>('.atlas-basemap-control--icon');
    const select=control?.querySelector<HTMLSelectElement>('select');
    expect(control).not.toBeNull();
    expect(select?.getAttribute('aria-label')).toBe('選擇地圖底圖');
    expect(select?.classList.contains('atlas-basemap-icon-select')).toBe(true);
    expect(select?.options).toHaveLength(4);
    expect(select?.options[3].textContent).toBe('OpenFreeMap Positron（道路／地名）');
    expect(select?.parentElement?.childNodes).toHaveLength(1);
  });

  it('按山峰 id 顯示本機照片、圖說及已跳脫的來源授權與修改聲明',()=>{
    const mountain={...fuji,id:'m001'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m001'),[mountain]);
    const figure=root.querySelector<HTMLElement>('.mt-detail .mt-mountain-photo')!;
    const image=figure.querySelector<HTMLImageElement>('img')!;
    expect(image.getAttribute('src')).toBe('/photos/mountains/m001.webp');
    expect(image.alt).toBe('山 <景色>');
    expect(figure.querySelector('figcaption')?.textContent).toContain('日本語の景色 & caption');
    expect(figure.querySelector('figcaption')?.textContent).toContain('A <B>');
    expect(figure.querySelector('figcaption')?.textContent).toContain('CC BY-SA 3.0');
    expect(figure.querySelector('figcaption')?.textContent).toContain('尺寸縮小、格式轉換');
    expect(Array.from(figure.querySelectorAll('a'),link=>link.getAttribute('href'))).toContain('https://example.org/?a=1&b=2');
    expect(figure.querySelector('a[href="https://creativecommons.org/licenses/by-sa/3.0/"]')).not.toBeNull();
    expect(image.closest('button')).toBeNull();
    expect(figure.innerHTML).not.toContain('A <B>');
  });

  it('熊野岳照片顯示本機檔案、PAKUTASO 攝影者與官方條款',()=>{
    const mountain={...fuji,id:'m018'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m018'),[mountain]);
    const figure=root.querySelector<HTMLElement>('.mt-detail .mt-mountain-photo')!;
    expect(figure.querySelector('img')?.getAttribute('src')).toBe('/photos/mountains/m018.jpg');
    expect(figure.querySelector('figcaption')?.textContent).toContain('Redsugar');
    expect(figure.querySelector('figcaption')?.textContent).toContain('沒有修改');
    expect(figure.querySelector('a[href="https://www.pakutaso.com/20210612180post-35449.html"]')).not.toBeNull();
    expect(figure.querySelector('a[href="https://www.pakutaso.com/userpolicy.html"]')?.textContent).toBe('PAKUTASO 使用條款');
  });

  it('大山照片保留 Hiroaki Kaneko 署名、CC BY-SA 授權與修改說明',()=>{
    const mountain={...fuji,id:'m092'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m092'),[mountain]);
    const figure=root.querySelector<HTMLElement>('.mt-detail .mt-mountain-photo')!;
    expect(figure.querySelector('img')?.getAttribute('src')).toBe('/photos/mountains/m092.webp');
    expect(figure.querySelector('figcaption')?.textContent).toContain('夏天喺鳥取花迴廊花田遠眺大山');
    expect(figure.querySelector('figcaption')?.textContent).toContain('Hiroaki Kaneko');
    expect(figure.querySelector('figcaption')?.textContent).toContain('CC BY-SA 3.0');
    expect(figure.querySelector('figcaption')?.textContent).toContain('縮細至 1600 × 1200，並轉為 WebP 格式');
    expect(figure.querySelector('a[href="https://creativecommons.org/licenses/by-sa/3.0/"]')).not.toBeNull();
  });

  it('草津白根山呈現本白根山山頂照片的作者、公有領域授權與修改說明',()=>{
    const mountain={...fuji,id:'m041'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m041'),[mountain]);
    const figure=root.querySelector<HTMLElement>('.mt-detail .mt-mountain-photo')!;
    expect(figure.querySelector('img')?.getAttribute('src')).toBe('/photos/mountains/m041.webp');
    expect(figure.querySelector('figcaption')?.textContent).toContain('Ys-energy');
    expect(figure.querySelector('figcaption')?.textContent).toContain('Public domain (author release; PD-self)');
    expect(figure.querySelector('figcaption')?.textContent).toContain('縮細至 1600 × 1067，並轉為 WebP 格式');
    expect(figure.querySelector('a[href="https://commons.wikimedia.org/wiki/File:Mount_Motoshirane_2010-03-14.jpg"]')).not.toBeNull();
    expect(figure.querySelector('a[href="https://creativecommons.org/licenses/by/2.5/"]')).toBeNull();
  });

  it('沒有主圖或補充圖時不輸出空相片區塊，且公共領域授權無網址時照原文呈現',()=>{
    const noPhoto={...fuji,id:'m000'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m000'),[noPhoto]);
    expect(root.querySelector('.mt-detail .mt-mountain-photo')).toBeNull();
    root.replaceChildren();
    const publicDomain={...fuji,id:'m049'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m049'),[publicDomain]);
    const mainPhoto=root.querySelector<HTMLElement>('.mt-detail .mt-mountain-photo')!;
    expect(mainPhoto.querySelector('figcaption')?.textContent).toContain('Public domain');
    expect(mainPhoto.querySelector('.mt-photo-modification')).toBeNull();
  });

  it('在山岳詳情彈窗內開啟相片燈箱後，Escape 只關燈箱並保留詳情與焦點',()=>{
    const mountain={...fuji,id:'m001'};
    mountJapaneseMountains(root,new URLSearchParams(),[mountain]);
    const marker=state.markers[0];marker.openPopup();
    (marker.popupElement as HTMLElement).querySelector<HTMLButtonElement>('.mt-popup-detail')!.click();
    const dispose=bindPhotoLightbox(root);
    const photo=root.querySelector<HTMLImageElement>('.mt-dialog-detail .mt-mountain-photo img')!;
    photo.click();
    const viewer=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(viewer.hasAttribute('open')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    expect(viewer.hasAttribute('open')).toBe(false);
    expect(root.querySelector<HTMLElement>('.mt-detail-dialog')?.hidden).toBe(false);
    expect(document.activeElement).toBe(photo);
    dispose();
  });
  it('研究照片燈箱開啟原始 WebP master，而 gallery 仍保留作者與授權',async()=>{
    const mountain={...fuji,id:'m001'};
    mountJapaneseMountains(root,new URLSearchParams('mount=m001'),[mountain]);
    const dispose=bindPhotoLightbox(root);
    await vi.waitFor(()=>expect(root.querySelector('.mt-photo-gallery img')).not.toBeNull());
    const photo=root.querySelector<HTMLImageElement>('.mt-photo-gallery img')!;
    const masterLink=photo.closest<HTMLAnchorElement>('a[href]')!;
    expect(masterLink.getAttribute('href')).toContain('/photos/mountains/research/m001-01.webp');
    expect(root.querySelector('.mt-photo-gallery figcaption')?.textContent).toContain('Japanexperterna.se');
    expect(root.querySelector('.mt-photo-gallery figcaption')?.textContent).toContain('CC BY-SA 3.0');
    photo.click();
    const viewer=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(viewer.querySelector<HTMLImageElement>('.photo-lightbox-image')?.src).toBe(new URL(masterLink.href,document.baseURI).href);
    expect(viewer.querySelector<HTMLImageElement>('.photo-lightbox-image')?.alt).toBe(photo.alt);
    dispose();
  });
  it('快速切換十座山時，只讓目前山的延遲回應更新研究卡片，且同山重選沿用快取',async()=>{
    const mountains=JAPAN_100_MOUNTAINS.slice(60,70);
    const pending=new Map<string,(response:any)=>void>();
    const fetcher=vi.fn((url:string)=>new Promise<any>(resolve=>pending.set(url,resolve)));
    vi.stubGlobal('fetch',fetcher);
    mountJapaneseMountains(root,new URLSearchParams(),mountains);
    for(const mountain of mountains)root.querySelector<HTMLButtonElement>(`.mt-list-item[data-mountain="${mountain.id}"]`)!.click();
    expect(pending.size).toBe(10);
    const last=mountains.at(-1)!;
    for(const mountain of [last,...mountains.slice(0,-1)]){
      const url=[...pending.keys()].find(value=>value.endsWith(`/mountain-enrichment/${mountain.id}.json`))!;
      pending.get(url)!({ok:true,status:200,json:async()=>research(`資料 ${mountain.id}`)});
    }
    await new Promise(resolve=>setTimeout(resolve,0));
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe(last.name);
    expect(root.querySelector('.mt-mountain-description')?.textContent).toBe(`資料 ${last.id}`);
    root.querySelector<HTMLButtonElement>(`.mt-list-item[data-mountain="${last.id}"]`)!.click();
    expect(fetcher).toHaveBeenCalledTimes(10);
    expect(fetcher.mock.calls.filter(([url])=>url.endsWith(`/mountain-enrichment/${last.id}.json`))).toHaveLength(1);
  });
  it('研究資料失敗時保留基本山岳資料，按重試可重新下載成功',async()=>{
    const mountain=JAPAN_100_MOUNTAINS.find(item=>item.id==='m071')!;
    const fetcher=vi.fn().mockResolvedValueOnce({ok:false,status:503,json:async()=>null}).mockResolvedValueOnce({ok:true,status:200,json:async()=>research('重試成功')});
    vi.stubGlobal('fetch',fetcher);
    mountJapaneseMountains(root,new URLSearchParams(`mount=${mountain.id}`),[mountain]);
    await vi.waitFor(()=>expect(root.querySelector('.mt-research-retry')).not.toBeNull());
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe(mountain.name);
    expect(root.querySelector('.mt-detail-extra')?.textContent).toContain('基本位置及登山連結仍可使用');
    root.querySelector<HTMLButtonElement>('.mt-research-retry')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.mt-mountain-description')?.textContent).toBe('重試成功'));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('從山岳地圖浮動視窗直接點擊縮圖也能開啟相片燈箱',()=>{
    const mountain={...fuji,id:'m001'};
    mountJapaneseMountains(root,new URLSearchParams(),[mountain]);
    const dispose=bindPhotoLightbox(root);
    const marker=state.markers[0];marker.openPopup();
    const photo=(marker.popupElement as HTMLElement).querySelector<HTMLImageElement>('.mt-popup-thumbnail')!;
    photo.click();
    const viewer=document.querySelector<HTMLDialogElement>('.photo-lightbox')!;
    expect(viewer.hasAttribute('open')).toBe(true);
    expect(viewer.querySelector<HTMLImageElement>('.photo-lightbox-image')?.src).toContain('photos/mountains/');
    viewer.querySelector<HTMLButtonElement>('.photo-lightbox-close')!.click();
    dispose();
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
  it('重設只移除百名山篩選參數並保留其他查詢、hash 與 history state',async()=>{
    const params=new URLSearchParams(`mount=${fuji.id}&area=${encodeURIComponent(fuji.region)}&q=富士&sort=high&find=北海道`);
    history.replaceState({directoryReturn:'keep'},'','/atlas/mountains/?'+params+'#regions');
    mountJapaneseMountains(root,params,[fuji]);

    root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!.click();
    await new Promise(resolve=>setTimeout(resolve,0));

    const url=new URL(location.href);
    expect(url.pathname).toBe('/atlas/mountains/');
    for(const key of ['mount','area','q','sort'])expect(url.searchParams.has(key)).toBe(false);
    expect(url.searchParams.get('find')).toBe('北海道');
    expect(url.hash).toBe('#regions');
    expect(history.state).toEqual({directoryReturn:'keep'});
  });
  it('地圖更新按鈕會執行百名山 map reset 而非重新整理頁面',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    root.querySelector<HTMLButtonElement>('.mt-list-item')!.click();
    state.markers[0].openPopup();
    const search=root.querySelector<HTMLInputElement>('.mt-search')!;
    search.value='富士';search.dispatchEvent(new Event('input',{bubbles:true}));
    const refresh=root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!;
    state.map.closePopup.mockClear();state.map.fitBounds.mockClear();
    refresh.click();
    refresh.click();
    await Promise.resolve();await Promise.resolve();
    expect(state.map.closePopup).toHaveBeenCalledOnce();
    expect(search.value).toBe('');
    expect(root.querySelector<HTMLSelectElement>('.mt-area')?.value).toBe('全部區域');
    expect(root.querySelector<HTMLSelectElement>('.mt-sort')?.value).toBe('name');
    expect(root.querySelector('.mt-list-item[aria-pressed="true"]')).toBeNull();
    expect(state.markerLayer.layers).toHaveLength(1);
    expect(state.map.fitBounds).toHaveBeenCalled();
    expect(refresh.disabled).toBe(false);
  });
  it('更新後清除所選山峰詳情並收合、重設地圖山峰選單',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    root.querySelector<HTMLButtonElement>('.mt-list-item')!.click();
    const pickerToggle=root.querySelector<HTMLButtonElement>('.mt-picker-toggle')!;
    pickerToggle.click();
    const pickerSearch=root.querySelector<HTMLInputElement>('.mt-picker-search input')!;
    pickerSearch.value='不存在';pickerSearch.dispatchEvent(new Event('input',{bubbles:true}));
    expect(root.querySelector('.mt-picker-panel')?.hasAttribute('hidden')).toBe(false);
    expect(root.querySelector<HTMLButtonElement>('.pa-picker-option')?.hidden).toBe(true);

    root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!.click();
    await new Promise(resolve=>setTimeout(resolve,0));

    expect(root.querySelector('.mt-detail-title')).toBeNull();
    expect(root.querySelector('.mt-detail')?.textContent).toContain('從地圖或下方目錄選一座山');
    expect(root.querySelector('.mt-detail')?.hasAttribute('data-mountain-id')).toBe(false);
    expect(root.querySelector('.mt-list-item[aria-pressed="true"]')).toBeNull();
    expect(pickerToggle.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.mt-picker-panel')?.hasAttribute('hidden')).toBe(true);
    expect(pickerToggle.getAttribute('aria-label')).toBe('選百名山');
    expect(pickerSearch.value).toBe('');
    expect(root.querySelector<HTMLButtonElement>('.pa-picker-option')?.hidden).toBe(false);
  });
  it('更新後較早開始的山岳研究請求不可回填詳情',async()=>{
    const mountain=JAPAN_100_MOUNTAINS.find(item=>item.id==='m100')!;
    let resolveFetch!:(response:any)=>void;
    const fetcher=vi.fn(()=>new Promise<any>(resolve=>{resolveFetch=resolve;}));
    vi.stubGlobal('fetch',fetcher);
    mountJapaneseMountains(root,new URLSearchParams(`mount=${mountain.id}`),[mountain]);
    await vi.waitFor(()=>expect(fetcher).toHaveBeenCalled());
    root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!.click();
    await vi.waitFor(()=>expect(root.querySelector('.mt-detail-title')).toBeNull());
    resolveFetch({ok:true,status:200,json:async()=>research('不應回填的舊資料')});
    await new Promise(resolve=>setTimeout(resolve,0));

    expect(root.querySelector('.mt-detail-title')).toBeNull();
    expect(root.querySelector('.mt-detail')?.textContent).toContain('從地圖或下方目錄選一座山');
    expect(root.querySelector('.mt-mountain-description')).toBeNull();
  });
  it('更新後移除定位藍點並恢復定位按鈕，同時仍可重新定位',async()=>{
    const previousGeolocation=Object.getOwnPropertyDescriptor(navigator,'geolocation');
    const positions:Array<(position:any)=>void>=[];
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:vi.fn((success:(position:any)=>void)=>positions.push(success))}});
    try{
      mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
      const locate=root.querySelector<HTMLButtonElement>('.mt-user-location')!;
      locate.click();
      positions.shift()!({coords:{latitude:35,longitude:139,accuracy:10}});
      expect(state.locationMarkers).toHaveLength(1);

      root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!.click();
      await new Promise(resolve=>setTimeout(resolve,0));

      expect(state.locationMarkers[0].remove).toHaveBeenCalledOnce();
      expect(locate.disabled).toBe(false);
      expect(locate.getAttribute('aria-label')).toBe('定位我目前位置');
      expect(locate.title).toBe('定位我目前位置');
      locate.click();
      expect(positions).toHaveLength(1);
    }finally{
      if(previousGeolocation)Object.defineProperty(navigator,'geolocation',previousGeolocation);else Reflect.deleteProperty(navigator,'geolocation');
    }
  });
  it('fullscreen 退出失敗時不拋錯，且仍完成 reset 與按鈕解鎖',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    const frame=root.querySelector<HTMLElement>('.mt-map-frame')!;
    const refresh=root.querySelector<HTMLButtonElement>('.atlas-map-refresh')!;
    Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>frame});
    Object.defineProperty(document,'exitFullscreen',{configurable:true,value:vi.fn(()=>Promise.reject(new Error('denied')))});
    refresh.click();
    await new Promise<void>(resolve=>setTimeout(resolve,0));
    expect(refresh.disabled).toBe(false);
    expect(root.querySelector('.mt-list-item[aria-pressed="true"]')).toBeNull();
    expect(root.querySelector('.mt-status')?.textContent).toContain('拒絕退出全螢幕');
    Object.defineProperty(document,'fullscreenElement',{configurable:true,value:null});
    Object.defineProperty(document,'exitFullscreen',{configurable:true,value:undefined});
  });

  it('主要山峰目錄按固定編號而非資料或山名順序排列',()=>{
    const mountains=[
      JAPAN_100_MOUNTAINS.find(mountain=>mountain.id==='m097')!,
      JAPAN_100_MOUNTAINS.find(mountain=>mountain.id==='m004')!,
      JAPAN_100_MOUNTAINS.find(mountain=>mountain.id==='m021')!,
    ];
    mountJapaneseMountains(root,new URLSearchParams(),mountains);
    expect(Array.from(root.querySelectorAll<HTMLButtonElement>('.mt-list-item'),button=>button.dataset.mountain)).toEqual(['m004','m021','m097']);
  });

  it.each(['地圖內山名選單','下方山峰目錄'])('手機從%s選取時顯示完整資料並定位地圖',source=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.map.fitBounds.mockClear();state.map.setView.mockClear();scrolled=[];
    if(source==='地圖內山名選單'){
      root.querySelector<HTMLButtonElement>('.pa-picker-toggle')!.click();
      root.querySelector<HTMLButtonElement>(`[data-mount-id="${fuji.id}"]`)!.click();
    }else root.querySelector<HTMLButtonElement>('.mt-list-item')!.click();
    expectFullCardAndLocatedMap();
    expect(state.markers[0].openPopup).toHaveBeenCalled();
    expect(scrolled).toContain(root.querySelector('.mt-map-frame'));
  });

  it('切換目錄選擇時，摘要及完整資料須對應新的山峰',()=>{
    const other=JAPAN_100_MOUNTAINS.find(mountain=>mountain.id!==fuji.id)!;
    mountJapaneseMountains(root,new URLSearchParams(),[fuji,other]);
    root.querySelector<HTMLButtonElement>(`.mt-list-item[data-mountain="${fuji.id}"]`)!.click();
    root.querySelector<HTMLButtonElement>(`.mt-list-item[data-mountain="${other.id}"]`)!.click();
    const marker=state.markers.find(item=>item.options.title.includes(other.name))!;
    expect(marker.openPopup).toHaveBeenCalled();
    expect(marker.popupElement?.textContent).toContain(`#${mountainNumber(other.id)} · ${other.name}`);
    (marker.popupElement as HTMLElement).querySelector<HTMLButtonElement>('.mt-popup-detail')!.click();
    expect(root.querySelector('.mt-dialog-detail .mt-detail-title')?.textContent).toBe(other.name);
  });

  it('點編號標記會聚焦地點，摘要可開完整資料並由定位返回山頂且不重開摘要',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.map.fitBounds.mockClear();state.map.setView.mockClear();scrolled=[];
    state.markers[0].handlers.click();
    expect(state.map.setView).toHaveBeenCalledWith([fuji.latitude,fuji.longitude],13,{animate:false});
    expect(state.markers[0].openPopup).toHaveBeenCalled();
    expect(state.markers[0].popupOptions).toMatchObject({autoPan:true,keepInView:true,autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
    expect(root.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    expect(state.markers[0].popupElement?.textContent).toContain(`#${mountainNumber(fuji.id)} · 富士山`);
    expect(state.markers[0].popupElement?.textContent).toContain('查看完整山峰資料');
    (state.markers[0].popupElement as HTMLElement).querySelector<HTMLButtonElement>('.mt-popup-detail')!.click();
    const dialog=root.querySelector<HTMLElement>('.mt-detail-dialog')!;
    expect(dialog.hidden).toBe(false);expect(dialog.querySelector('.mt-detail-title')?.textContent).toBe('富士山');
    state.map.setView.mockClear();dialog.querySelector<HTMLButtonElement>('.mt-locate-mountain')!.click();
    expect(dialog.hidden).toBe(true);
    await flushDialogReturn();
    expect(state.map.setView).toHaveBeenCalledWith([35,138],13,{animate:false});
    expect(state.markers[0].openPopup).toHaveBeenCalledTimes(1);
    expect(state.map.closePopup).toHaveBeenCalled();
  });
  it.each(['blank map','summary close button'] as const)('%s 關閉摘要後將目前山峰置中且不重開 popup',async closeVia=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    const marker=state.markers[0];marker.handlers.click();
    state.map.setView.mockClear();state.map.closePopup.mockClear();
    if(closeVia==='blank map')state.map.handlers.click();
    else{
      const close=document.createElement('a');close.className='leaflet-popup-close-button';
      root.querySelector('.mt-map')!.append(close);close.click();
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
    }
    expect(state.map.closePopup).toHaveBeenCalled();
    expect(state.map.setView).toHaveBeenLastCalledWith([fuji.latitude,fuji.longitude],13,{animate:false});
    expect(marker.openPopup).toHaveBeenCalledTimes(1);
  });
  it('從目錄選取山峰後，關閉、Escape 及遮罩關閉均回到山頂且不重開摘要',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    root.querySelector<HTMLButtonElement>('.mt-list-item')!.click();
    const marker=state.markers[0];
    const clickPopupDetail=()=>{
      marker.openPopup();
      const popupButton=(marker.popupElement as HTMLElement).querySelector('.mt-popup-detail') as HTMLButtonElement;
      popupButton.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      expect(root.querySelector<HTMLElement>('.mt-detail-dialog')?.hidden).toBe(false);
      expect(root.querySelector('.mt-dialog-detail .mt-detail-title')?.textContent).toBe('富士山');
    };
    clickPopupDetail();
    root.querySelector<HTMLButtonElement>('.mt-dialog-close')!.click();
    expect(root.querySelector<HTMLElement>('.mt-detail-dialog')?.hidden).toBe(true);
    await flushDialogReturn();
    expect(state.map.setView).toHaveBeenLastCalledWith([35,138],13,{animate:false});
    expect(state.map.closePopup).toHaveBeenCalledTimes(1);
    clickPopupDetail();
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    expect(root.querySelector<HTMLElement>('.mt-detail-dialog')?.hidden).toBe(true);
    await flushDialogReturn();
    clickPopupDetail();
    const dialog=root.querySelector<HTMLElement>('.mt-detail-dialog')!;
    dialog.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    expect(dialog.hidden).toBe(true);
    await flushDialogReturn();
    expect(state.map.setView).toHaveBeenLastCalledWith([35,138],13,{animate:false});
    expect(state.map.closePopup).toHaveBeenCalledTimes(3);
    expect(marker.openPopup).toHaveBeenCalledTimes(4);
    expect(scrolled.at(-1)).toBe(root.querySelector('.mt-map-frame'));
  });
  it('將精確山名嵌在對應圖釘內，並於縮放及平移後重算標籤',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    expect(state.markers[0].options.icon.html).toContain('class="mt-mountain-label" aria-hidden="true">富士山</span>');
    expect(state.markers[0].bindTooltip).not.toHaveBeenCalled();
    expect(state.map.handlers).toHaveProperty('zoomend');
    expect(state.map.handlers).toHaveProperty('moveend');
  });
  it('在山峰編號摘要旁顯示原有山景縮圖',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[{...fuji,id:'m001'}]);
    const popup=document.createElement('div');popup.innerHTML=state.markers[0].popupContent;
    const image=popup.querySelector<HTMLImageElement>('.mt-popup-thumbnail');
    expect(image?.getAttribute('src')).toContain('/photos/mountains/m001.webp');
    expect(image?.alt).toBe('山 <景色>');expect(image?.getAttribute('loading')).toBe('lazy');
    expect(popup.querySelector('.mt-map-popup-heading')?.classList.contains('has-thumbnail')).toBe(true);
  });
  it('在百名山圖釘摘要提供使用山峰座標的 Street View 連結',()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    const marker=state.markers[0],popup=document.createElement('div');popup.innerHTML=marker.popupContent;
    const link=popup.querySelector<HTMLAnchorElement>('.mt-popup-street-view')!;
    expect(new URL(link.href).searchParams.get('map_action')).toBe('pano');
    expect(new URL(link.href).searchParams.get('viewpoint')).toBe(`${fuji.latitude},${fuji.longitude}`);
    expect(link.target).toBe('_blank');expect(link.rel).toContain('noopener');
  });
  it('在每個獨立圖釘和目錄列顯示同一固定編號',()=>{
    const subset=JAPAN_100_MOUNTAINS.slice(0,3);
    mountJapaneseMountains(root,new URLSearchParams(),subset);
    expect(state.markerLayer.layers).toHaveLength(3);
    subset.forEach(mountain=>{
      const number=mountainNumber(mountain.id),marker=state.markers.find(item=>item.options.title.includes(mountain.name))!;
      expect(marker.options.title).toContain(`#${number} · ${mountain.name}`);
      expect(marker.options.icon.html).toContain(`class="mt-marker-number" x="16" y="17.5">${number}</text>`);
      expect(root.querySelector(`[data-mountain="${mountain.id}"] .mt-list-name`)?.textContent).toBe(`#${number} · ${mountain.name}`);
    });
  });
  it('讓詳情中的本頁定位按鈕在手機將地圖框置中並返回該山頂座標',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.markers[0].handlers.click();
    (state.markers[0].popupElement as HTMLElement).querySelector<HTMLButtonElement>('.mt-popup-detail')!.click();
    state.map.setView.mockClear();
    root.querySelector<HTMLButtonElement>('.mt-dialog-detail .mt-locate-mountain')!.click();
    await flushDialogReturn();
    expect(state.map.setView).toHaveBeenCalledWith([35,138],13,{animate:false});
    expect(document.activeElement).toBe(root.querySelector('.mt-map'));
    expect(state.map.closePopup).toHaveBeenCalled();
    expect(scrolled.at(-1)).toBe(root.querySelector('.mt-map-frame'));
  });
  it('從定位後按 Back 可回到原山峰資料視窗，而不是離開百名山頁面',async()=>{
    mountJapaneseMountains(root,new URLSearchParams(),[fuji]);
    state.markers[0].handlers.click();
    (state.markers[0].popupElement as HTMLElement).querySelector<HTMLButtonElement>('.mt-popup-detail')!.click();
    expect(history.state.mountainDialog).toBe(fuji.id);
    root.querySelector<HTMLButtonElement>('.mt-dialog-detail .mt-locate-mountain')!.click();
    await flushDialogReturn();
    expect(history.state.mountainMap).toBe(fuji.id);
    history.pushState({mountainDialog:fuji.id},'',location.href);
    window.dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
    expect(root.querySelector<HTMLElement>('.mt-detail-dialog')?.hidden).toBe(false);
    expect(root.querySelector('.mt-dialog-detail .mt-detail-title')?.textContent).toBe('富士山');
    expect(state.map.setView).toHaveBeenLastCalledWith([35,138],13,{animate:false});
  });
});
