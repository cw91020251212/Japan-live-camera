// @vitest-environment jsdom
import {existsSync, readFileSync} from 'node:fs';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {fixture} from './fixtures/heritage';
import {HERITAGE_DATA} from '../src/heritage-data';
import {getPlaceLocation} from '../src/place-locations';
import heritageRaw from '../data/world-heritage.json';
const state=vi.hoisted(()=>({markers:[] as any[],map:undefined as any,mapOptions:undefined as any,markerLayer:undefined as any}));
vi.mock('leaflet',()=>({default:{
  DomEvent:{stop:vi.fn()},map:(_element:HTMLElement,options:any)=>{const map={fitBounds:vi.fn(),setView:vi.fn(),getZoom:vi.fn(()=>10),addLayer:vi.fn(),on:vi.fn(),invalidateSize:vi.fn(),remove:vi.fn(),closePopup:vi.fn(()=>state.markers.forEach(marker=>marker.popupOpen=false)),scrollWheelZoom:{enable:vi.fn(),disable:vi.fn()}};state.map=map;state.mapOptions=options;return map;},
  popup:()=>({setLatLng(){return this;},setContent(content:HTMLElement){document.body.append(content);return this;},openOn(){return this;}}),
  tileLayer:()=>({addTo:vi.fn()}),latLng:(lat:number,lon:number)=>[lat,lon],latLngBounds:(points:any)=>points,divIcon:(options:any)=>options,
  marker:(point:any,options:any)=>{const marker={point,options,handlers:{} as Record<string,(event?:any)=>void>,element:document.createElement('div'),popupContent:'',popupOptions:{},popupOpen:false,on(event:string,fn:()=>void){this.handlers[event]=fn;return this;},bindPopup(content:string,popupOptions:any){this.popupContent=content;this.popupOptions=popupOptions;return this;},openPopup(){this.popupOpen=true;return this;},getElement(){return this.element;},setZIndexOffset:vi.fn()};state.markers.push(marker);return marker;},
  layerGroup:()=>{const layer={layers:[] as any[],clearLayers(){this.layers=[];},addLayer(marker:any){this.layers.push(marker);return this;},addTo(map:any){map.addLayer(this);return this;}};state.markerLayer=layer;return layer;},
} }));
import {heritageOriginalPin,layoutHeritageMarkers,mountHeritage,visibleHeritageLabels} from '../src/heritage-map';
let root:HTMLElement;
const select=(css:string,value:string)=>{const el=root.querySelector<HTMLSelectElement>(css)!;el.value=value;el.dispatchEvent(new Event('change'));};
const popupFor=(marker:any)=>{const popup=document.createElement('div');popup.innerHTML=marker.popupContent;root.querySelector('.wh-map')!.append(popup);return popup;};
beforeEach(()=>{state.markers=[];history.replaceState({},'','/heritage/');root=document.createElement('main');document.body.append(root);});
afterEach(()=>{root.remove();vi.restoreAllMocks();});
describe('nationwide heritage interaction',()=>{
  it('only subtracts the previous visual offset while Leaflet has retained that transform',()=>{
    const pin={left:100,top:150,right:132,bottom:182},previous={x:40,y:-20,composed:'base translate(40px, -20px)'};
    expect(heritageOriginalPin(pin,previous.composed,previous)).toEqual({left:60,top:170,right:92,bottom:202});
    expect(heritageOriginalPin(pin,'new Leaflet position',previous)).toEqual(pin);
  });
  it('keeps the eight overview pins clickable without covering other heritage pins',()=>{
    const candidates=Array.from({length:8},(_,index)=>({id:String(47+index),selected:false,pin:{left:300,top:200,right:332,bottom:232}}));
    const obstacles=[{left:300,top:200,right:332,bottom:232},{left:250,top:200,right:282,bottom:232}];
    const offsets=layoutHeritageMarkers(candidates,obstacles,{left:0,top:0,right:700,bottom:500});
    const shown=candidates.map(candidate=>{const o=offsets.get(candidate.id)??{x:0,y:0},p=candidate.pin;return {left:p.left+o.x,top:p.top+o.y,right:p.right+o.x,bottom:p.bottom+o.y};});
    const overlaps=(a:{left:number;right:number;top:number;bottom:number},b:typeof a)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    for(const pin of shown)for(const obstacle of obstacles)expect(overlaps(pin,obstacle)).toBe(false);
    for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++)expect(overlaps(shown[i],shown[j])).toBe(false);
  });
  it.each([false,true])('moves the Fujisan summit marker away from an overlapping heritage marker when another marker is selected=%s',selected=>{
    const pin={left:100,top:100,right:132,bottom:132},candidates=[{id:'37',pin,selected:false},{id:'48',pin:{left:260,top:100,right:292,bottom:132},selected}],obstacles=[{left:100,top:100,right:132,bottom:132}];
    const offset=layoutHeritageMarkers(candidates,obstacles,{left:0,top:0,right:400,bottom:300}).get('37')??{x:0,y:0};
    const shown={left:pin.left+offset.x,top:pin.top+offset.y,right:pin.right+offset.x,bottom:pin.bottom+offset.y};
    expect(shown.left<obstacles[0].right+2&&shown.right>obstacles[0].left-2&&shown.top<obstacles[0].bottom+2&&shown.bottom>obstacles[0].top-2).toBe(false);
  });
  it.each(['48','54'])('leaves space for the selected #%s label after the pins fan out',selected=>{
    const pins=[['47',379.5,260],['48',370.5,249],['49',371.5,249],['50',371.5,248],['51',373.5,248],['52',372.5,248],['53',373.5,247],['54',375.5,246]] as const;
    const candidates=pins.map(([id,x,y])=>({id,selected:id===selected,pin:{left:x,top:y,right:x+32,bottom:y+32}}));
    const offsets=layoutHeritageMarkers(candidates);
    const displayed=candidates.map(candidate=>{const offset=offsets.get(candidate.id)??{x:0,y:0},p=candidate.pin;return {...candidate,pin:{left:p.left+offset.x,top:p.top+offset.y,right:p.right+offset.x,bottom:p.bottom+offset.y},label:{left:0,top:0,right:160,bottom:28}};});
    expect(visibleHeritageLabels(displayed,{left:90,top:16,right:670,bottom:516},[]).has(selected)).toBe(true);
  });
  it.each(['48','54'])('keeps the selected overlapping Oshino Hakkai pin #%s paired with its own label',selected=>{
    // Screen rectangles measured at the normal component-selection zoom, with official coordinates unchanged.
    const pins=[['47',379.5,260],['48',370.5,249],['49',371.5,249],['50',371.5,248],['51',373.5,248],['52',372.5,248],['53',373.5,247],['54',375.5,246]] as const;
    const candidates=pins.map(([id,x,y])=>({id,selected:id===selected,pin:{left:x,top:y,right:x+32,bottom:y+32},label:{left:0,top:0,right:128,bottom:28}}));
    const before=JSON.stringify(candidates);
    const positions=visibleHeritageLabels(candidates,{left:90,top:16,right:670,bottom:516},[]);
    expect(positions.has(selected)).toBe(true);
    expect(positions.has(selected==='48'?'54':'48')).toBe(false);
    expect(JSON.stringify(candidates)).toBe(before);
  });
  it('hides names from every colliding pin when no pin is selected',()=>{
    const pins=[['47',379.5,260],['48',370.5,249],['49',371.5,249],['50',371.5,248],['51',373.5,248],['52',372.5,248],['53',373.5,247],['54',375.5,246]] as const;
    const candidates=pins.map(([id,x,y])=>({id,selected:false,pin:{left:x,top:y,right:x+32,bottom:y+32},label:{left:0,top:0,right:128,bottom:28}}));
    expect(visibleHeritageLabels(candidates,{left:90,top:16,right:670,bottom:516},[]).size).toBe(0);
  });
  it('identifies the selected #62 marker by its exact name in the map readout',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const marker=state.markers.find(item=>item.options.title.startsWith('#62 ·'))!;
    marker.handlers.click();
    expect(marker.element.classList.contains('is-selected')).toBe(true);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain('#62 · 富士山：信仰與藝術之源 · 忍野八海：御釜池');
  });
  it('visually fans out the eight overlapping Oshino pins without changing coordinates or marker count',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const measured=new Map([['47',[379.5,260]],['48',[370.5,249]],['49',[371.5,249]],['50',[371.5,248]],['51',[373.5,248]],['52',[372.5,248]],['53',[373.5,247]],['54',[375.5,246]]] as const);
    const candidates=state.markers.filter(marker=>measured.has(marker.options.title.match(/^#(\d+)/)?.[1]??'')).map(marker=>{
      const id=marker.options.title.match(/^#(\d+)/)![1],[left,top]=measured.get(id)!;
      return {id,selected:id==='48',point:marker.point,pin:{left,top,right:left+32,bottom:top+32}};
    });
    expect(candidates).toHaveLength(8);
    const original=candidates.map(({id,point})=>[id,[...point]]);
    const offsets=layoutHeritageMarkers(candidates);
    const shown=candidates.map(candidate=>{
      const offset=offsets.get(candidate.id)??{x:0,y:0};
      return {id:candidate.id,left:candidate.pin.left+offset.x,top:candidate.pin.top+offset.y,right:candidate.pin.right+offset.x,bottom:candidate.pin.bottom+offset.y};
    });
    for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++){
      const a=shown[i],b=shown[j];
      expect(a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2,`${a.id} overlaps ${b.id}`).toBe(false);
    }
    expect(offsets.get('48')).toEqual({x:0,y:0});
    expect(candidates.map(({id,point})=>[id,[...point]])).toEqual(original);
    expect(state.markerLayer.layers).toHaveLength(103);
    const oshino=state.markers.filter(marker=>marker.options.title.includes('忍野八海：'));
    expect(oshino).toHaveLength(8);
    expect(oshino.every(marker=>marker.options.icon.html.includes('wh-marker-leader'))).toBe(true);
    const summit=state.markers.find(marker=>marker.options.title.startsWith('#51 ·'))!;
    expect(summit.options.icon.html).toContain('class="wh-marker-leader"');
    expect(state.markers.filter(marker=>!marker.options.title.includes('忍野八海：')&&!marker.options.title.startsWith('#51 ·')).every(marker=>!marker.options.icon.html.includes('wh-marker-leader'))).toBe(true);
  });

  it('gives every verified component a marker and a list button with cultural/natural distinction',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(root.querySelectorAll('.wh-site-select')).toHaveLength(3);
    expect(root.querySelectorAll('.wh-place-select')).toHaveLength(4);
    expect(state.markerLayer.layers).toHaveLength(4);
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
    expect(root.querySelector('#wh-map-help')?.textContent).toContain('● 文化遺產 ● 自然遺產');
    expect(root.querySelector('#wh-map-help')?.textContent).toContain('定位仍使用原座標');
    expect(root.querySelector<HTMLElement>('.wh-selection')?.hidden).toBe(true);
    expect(root.querySelector('.wh-selection')?.textContent).toBe('');
  });
  it('在有合適本地照片的遺產彈窗顯示小圖，並讓無相片或不安全路徑回退為純標題',()=>{
    const photo={url:'/photos/heritage-test.webp',caption:'測試相片',alt:'測試遺產相片',author:'測試作者',license:'CC BY 4.0',sourceUrl:'https://example.org/photo',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',width:1200,height:800};
    const data={...fixture,sites:fixture.sites.map(site=>site.id==='1418'?{...site,photo}:site.id==='661'?{...site,photo:{...photo,url:'/photos/../outside.webp'}}:site)};
    mountHeritage(root,new URLSearchParams(),data);
    const withPhoto=popupFor(state.markers.find(marker=>marker.options.title.includes('三保松原'))!);
    const image=withPhoto.querySelector<HTMLImageElement>('.wh-popup-thumbnail')!;
    expect(image.getAttribute('src')).toContain('photos/heritage-test.webp');
    expect(image.alt).toBe(photo.alt);expect(image.getAttribute('loading')).toBe('lazy');
    expect(withPhoto.querySelector('.wh-popup-heading')?.textContent).toContain('富士山（測試）');
    expect(popupFor(state.markers.find(marker=>marker.options.title.includes('屋久島'))!).querySelector('img')).toBeNull();
    const unsafe=popupFor(state.markers.find(marker=>marker.options.title.includes('姬路城'))!);
    expect(unsafe.querySelector('img')).toBeNull();expect(unsafe.querySelector('h3')?.textContent).toBe('姬路城（測試）');
  });
  it('keeps popup auto-pan clear of the fullscreen control',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    expect(state.markers.every(marker=>marker.popupOptions.autoPan&&marker.popupOptions.keepInView)).toBe(true);
    expect(state.markers.every(marker=>marker.popupOptions.autoPanPaddingTopLeft[1]>=70)).toBe(true);
    expect(state.markers.every(marker=>marker.popupOptions.autoPanPaddingBottomRight[0]>=52)).toBe(true);
    expect(readFileSync('src/heritage.css','utf8')).toContain('width:44px;height:44px');
  });
  it.each(['blank map','summary close button'] as const)('%s 關閉摘要後回到同一個世界遺產地點中心',async closeVia=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const marker=state.markers[0];marker.handlers.click();state.map.setView.mockClear();
    if(closeVia==='blank map'){
      const mapClick=state.map.on.mock.calls.find((call:any[])=>call[0]==='click')?.[1] as (()=>void)|undefined;
      expect(mapClick).toBeTypeOf('function');mapClick!();
    }else{
      const close=document.createElement('a');close.className='leaflet-popup-close-button';
      root.querySelector('.wh-map')!.append(close);close.click();
      await new Promise<void>(resolve=>window.requestAnimationFrame(()=>resolve()));
    }
    expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,10,{animate:false});
    expect(state.map.closePopup).toHaveBeenCalled();expect(marker.popupOpen).toBe(false);
  });
  it('shows each site as a separate numbered map marker and names it in the directory',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    const member=state.markers.find(m=>m.options.title.includes('三保松原'))!;
    const count=state.markers.length;
    expect(state.markerLayer.layers).toHaveLength(count);
    expect(state.markerLayer.layers).toContain(member);
    expect(state.markerLayer.layers.every((marker:any)=>/^#\d{2} · /.test(marker.options.title))).toBe(true);
    expect(root.querySelector('.wh-cluster')).toBeNull();
    const directory=root.querySelector<HTMLButtonElement>('.wh-place-select[data-site="1418"][data-place="1"]')!;
    directory.click();
    expect(state.markers).toHaveLength(count);expect(state.markerLayer.layers).toContain(member);
    expect(member.element.classList.contains('is-selected')).toBe(true);
    expect(state.map.setView).toHaveBeenLastCalledWith(member.point,11,{animate:false});
    expect(new URLSearchParams(location.search).get('pref')).toBe('22');
  });
  it('keeps all 103 real pins and immediately selects each precise Nara component on arrival',()=>{
    for(const id of ['660','870','1757']){
      const site=HERITAGE_DATA.sites.find(site=>site.id===id)!;
      site.places.forEach((place,index)=>{
        mountHeritage(root,new URLSearchParams(`site=${id}&pref=29&place=${index}`),HERITAGE_DATA);
        expect(state.markerLayer.layers).toHaveLength(103);
        const active=state.markerLayer.layers.filter((marker:any)=>marker.element.classList.contains('is-selected'));
        expect(active).toHaveLength(1);expect(active[0].point).toEqual([place.lat,place.lon]);
        expect(state.map.setView).toHaveBeenLastCalledWith([place.lat,place.lon],11,{animate:false});
        expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
        expect(new URLSearchParams(location.search).get('place')).toBe(String(index));
      });
    }
  });
  it('renders all 25 UNESCO Fujisan components and a summit marker at the official coordinate',()=>{
    const expected=[
      {code:'22',label:'富士山上部區域（山頂代表點）',lat:35.3608305556,lon:138.7274972222,alsoCodes:['19']},
      {code:'22',label:'山宮淺間神社',lat:35.2711083333,lon:138.6369416667},
      {code:'22',label:'村山淺間神社',lat:35.2613888889,lon:138.6663888889},
      {code:'22',label:'須山淺間神社',lat:35.2544416667,lon:138.8488888889},
      {code:'22',label:'富士淺間神社（須走淺間神社）',lat:35.3625,lon:138.8633305556},
      {code:'19',label:'富士御室淺間神社',lat:35.5105555556,lon:138.7458305556},
      {code:'19',label:'御師住宅（舊外川家）',lat:35.4799972222,lon:138.7958305556},
      {code:'19',label:'御師住宅（小佐野家）',lat:35.4761083333,lon:138.7938888889},
      {code:'19',label:'山中湖',lat:35.4211083333,lon:138.8755555556},
      {code:'19',label:'河口湖',lat:35.5130555556,lon:138.7466666667},
      {code:'19',label:'忍野八海：出口池',lat:35.4536083333,lon:138.8366666667},
      {code:'19',label:'忍野八海：御釜池',lat:35.4594416667,lon:138.8305555556},
      {code:'19',label:'忍野八海：底抜池',lat:35.4594416667,lon:138.8313888889},
      {code:'19',label:'忍野八海：銚子池',lat:35.4599972222,lon:138.8316666667},
      {code:'19',label:'忍野八海：湧池',lat:35.4599972222,lon:138.8327777778},
      {code:'19',label:'忍野八海：濁池',lat:35.4602777778,lon:138.8325},
      {code:'19',label:'忍野八海：鏡池',lat:35.4608305556,lon:138.8330555556},
      {code:'19',label:'忍野八海：菖蒲池',lat:35.4613888889,lon:138.8341666667},
      {code:'19',label:'船津熔岩樹型',lat:35.4527777778,lon:138.7541666667},
      {code:'19',label:'吉田熔岩樹型',lat:35.4472194444,lon:138.7594416667},
      {code:'22',label:'人穴富士講遺跡',lat:35.3616666667,lon:138.5913888889},
      {code:'22',label:'白糸瀑布',lat:35.3130555556,lon:138.5872194444},
    ];
    const fuji=HERITAGE_DATA.sites.find(site=>site.id==='1418')!;
    expect(fuji.places).toHaveLength(25);
    expect(fuji.places.slice(3)).toMatchObject(expected);
    const summit=fuji.places.find(place=>place.label==='富士山上部區域（山頂代表點）')!;
    mountHeritage(root,new URLSearchParams(`site=1418&pref=22&place=${fuji.places.indexOf(summit)}`),HERITAGE_DATA);
    expect(state.markerLayer.layers).toHaveLength(103);
    const marker=state.markers.find(item=>item.options.title.includes(summit.label))!;
    expect(marker.options.title).toContain('#51');
    expect(marker.point).toEqual([35.3608305556,138.7274972222]);
    expect(root.querySelector('.wh-selected-place')?.textContent).toContain(summit.label);
  });
  it('aligns Hagi marker #77, its title and licensed photo with the selected representative location',()=>{
    const site=HERITAGE_DATA.sites.find(item=>item.id==='1484')!,index=site.places.findIndex(place=>place.label==='萩反射爐'),place=site.places[index];
    expect(index).toBeGreaterThanOrEqual(0);
    expect(place).toMatchObject({code:'35',lat:34.42815278,lon:131.41829722});
    mountHeritage(root,new URLSearchParams(`site=1484&pref=35&place=${index}`),HERITAGE_DATA);
    const marker=state.markers.find(item=>item.options.title.includes('萩反射爐'))!;
    expect(marker.options.title).toContain('#77');expect(marker.point).toEqual([place.lat,place.lon]);
    expect(marker.popupContent).toContain('<h3>萩反射爐</h3>');
    expect(marker.popupContent).toContain('明治日本工業革命遺產');
    expect(marker.popupContent).toContain('heritage-1484-hagi-01.jpg');
    expect(marker.popupContent).toContain('照片：萩反射爐');
    expect(root.querySelector('.wh-selected-place')?.textContent).toContain('萩反射爐');
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`);
    const article=root.querySelector<HTMLElement>('.wh-detail')!;
    expect(article.querySelector('.wh-detail-title')?.textContent).toBe('#77 · 萩反射爐');
    expect(article.querySelector('.wh-selected-property')?.textContent).toBe('所屬世界遺產：明治日本工業革命遺產');
    const image=article.querySelector<HTMLImageElement>('.wh-photo img')!;
    expect(image.getAttribute('src')).toContain('/photos/heritage-1484-hagi-01.jpg');
    expect(image.alt).toContain('萩反射爐');
    expect(article.querySelector('.wh-photo figcaption')?.textContent).toContain('萩反射爐');
    const credits=article.querySelectorAll<HTMLAnchorElement>('.wh-photo figcaption a');
    expect(credits[0].textContent).toBe('Indiana jo');
    expect(credits[0].href).toContain('File:%E8%90%A9%E5%8F%8D%E5%B0%84%E7%82%89_01.jpg');
    expect(credits[1].textContent).toBe('CC BY-SA 4.0');
    expect(credits[1].href).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(article.querySelector<HTMLElement>('.place-location')?.dataset.locationId).toBe('heritage-component:1484:3');
    expect(article.querySelector('.place-location-coordinates')?.textContent).toBe(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`);
    const selectedRow=article.querySelector('.wh-place-links li.is-selected');
    expect(selectedRow?.textContent).toContain('萩反射爐');
    expect(selectedRow?.querySelector('.wh-place-coordinates')?.textContent).toContain(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`);
  });
  it('moves heritage-map #75, #76, #77 and #82 to the Japanese Wikipedia primary coordinates',()=>{
    const expected=[
      {number:'#75',code:'03',label:'橋野鐵礦山',lat:39.34386111,lon:141.68241667,locationId:'heritage-component:1484:1',wiki:'https://ja.wikipedia.org/wiki/橋野高炉跡'},
      {number:'#76',code:'22',label:'韮山反射爐',lat:35.03936111,lon:138.96202778,locationId:'heritage-component:1484:2',wiki:'https://ja.wikipedia.org/wiki/韮山反射炉'},
      {number:'#77',code:'35',label:'萩反射爐',lat:34.42815278,lon:131.41829722,locationId:'heritage-component:1484:3',wiki:'https://ja.wikipedia.org/wiki/萩反射炉'},
      {number:'#82',code:'46',label:'舊集成館',lat:31.61722222,lon:130.57694444,locationId:'heritage-component:1484:8',wiki:'https://ja.wikipedia.org/wiki/仙巌園'},
    ];
    const unchanged=[
      {code:'40',label:'官營八幡製鐵所',lat:33.8666666667,lon:130.8},
      {code:'41',label:'三重津海軍所跡',lat:33.2,lon:130.3333333333},
      {code:'42',label:'舊哥拉巴住宅',lat:32.7333333333,lon:129.8666666667},
      {code:'43',label:'三角西港',lat:32.6166666667,lon:130.45},
    ];
    const site=HERITAGE_DATA.sites.find(item=>item.id==='1484')!;
    const rawSite=(heritageRaw.sites as {id:string;places:{code:string;label:string;lat:number;lon:number;photo?:{url:string}}[]}[]).find(item=>item.id==='1484')!;
    let sequence=0;
    const numbers=new Map<string,string>();
    for(const item of HERITAGE_DATA.sites)for(const place of item.places)numbers.set(`${item.id}:${item.places.indexOf(place)}`,String(++sequence).padStart(2,'0'));
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    for(const item of expected){
      const index=site.places.findIndex(place=>place.label===item.label),place=site.places[index],raw=rawSite.places.find(candidate=>candidate.label===item.label)!;
      const location=getPlaceLocation(item.locationId,item.label);
      expect(numbers.get(`1484:${index}`)).toBe(item.number.slice(1));
      expect(place).toMatchObject({code:item.code,lat:item.lat,lon:item.lon});
      expect(raw).toMatchObject({code:item.code,lat:item.lat,lon:item.lon});
      expect(location).toMatchObject({latitude:item.lat,longitude:item.lon,kind:'representative'});
      expect(location?.label).toContain('維基百科');
      expect(location?.sources.map(source=>source.url)).toContain(new URL(item.wiki).href);
      const marker=state.markers.find(marker=>marker.options.title.startsWith(item.number)&&marker.options.title.includes(item.label))!;
      expect(marker.point).toEqual([item.lat,item.lon]);
    }
    expect(site.places.find(place=>place.label==='萩反射爐')?.photo?.url).toBe('/photos/heritage-1484-hagi-01.jpg');
    expect(rawSite.places.find(place=>place.label==='萩反射爐')?.photo?.url).toBe('/photos/heritage-1484-hagi-01.jpg');
    for(const item of unchanged){
      expect(site.places.find(place=>place.label===item.label)).toMatchObject(item);
      expect(rawSite.places.find(place=>place.label===item.label)).toMatchObject(item);
    }
    expect(getPlaceLocation('heritage-site:1484','明治日本工業革命遺產')).toMatchObject({latitude:39.3166666667,longitude:141.6666666667});
  });
  it('keeps the Hashima photo as the site overview while Hashino and Hagi stay component-specific',()=>{
    const site=HERITAGE_DATA.sites.find(item=>item.id==='1484')!,hagi=site.places.find(place=>place.label==='萩反射爐')!,hashinoPlace=site.places.find(place=>place.label==='橋野鐵礦山')!;
    expect(site.photo?.sourceUrl).toContain('File:Gunkanjima.jpg');
    expect(site.photo?.creditLine).toBe('照片：端島（通稱軍艦島）');
    expect(hagi.photo?.caption).toContain('萩反射爐');
    expect(hashinoPlace.photo?.url).toBe('/photos/heritage-1484-hashino-01.jpg');
    expect(hashinoPlace.photo?.caption).toContain('橋野鐵礦山');
    mountHeritage(root,new URLSearchParams('site=1484&pref=03&place=0'),HERITAGE_DATA);
    const article=root.querySelector<HTMLElement>('.wh-detail')!,overview=article.querySelector<HTMLImageElement>('.wh-photo img')!;
    expect(overview.getAttribute('src')).toContain('/photos/heritage-1484-hashino-01.jpg');
    expect(overview.getAttribute('src')).not.toContain('article-42-f33f2a9ef6e1.webp');
    expect(article.querySelector('.wh-photo-credit-line')?.textContent).toBe('照片：橋野鐵礦山高爐遺構');
    const hashino=state.markers.find(item=>item.options.title.includes('橋野鐵礦山'))!;
    expect(hashino.popupContent).toContain('heritage-1484-hashino-01.jpg');
    expect(hashino.popupContent).not.toContain('article-42-f33f2a9ef6e1.webp');
    expect(hashino.popupContent).toContain('<p class="wh-popup-photo-caption">照片：橋野鐵礦山高爐遺構</p>');
  });
  it('gives verified Meiji components their own photos and keeps the Hashima photo as the site overview',()=>{
    const replacements=[
      {number:'#75',label:'橋野鐵礦山',lat:39.34386111,lon:141.68241667,file:'heritage-1484-hashino-01.jpg',source:'File:Hashino-sanbankouroato.jpg',credit:'照片：橋野鐵礦山高爐遺構'},
      {number:'#76',label:'韮山反射爐',lat:35.03936111,lon:138.96202778,file:'heritage-1484-nirayama-01.jpg',source:'File:Nirayama_Reverberatory_Furnaces.jpg',credit:'照片：韮山反射爐'},
      {number:'#78',label:'官營八幡製鐵所',lat:33.8666666667,lon:130.8,file:'heritage-1484-yawata-01.jpg',source:'File:%E5%85%AB%E5%B9%A1%E8%A3%BD%E9%90%B5%E6%89%80_%E4%BF%AE%E7%B9%95%E5%B7%A5%E5%A0%B4.jpg',credit:'照片：官營八幡製鐵所修繕工場'},
      {number:'#79',label:'三重津海軍所跡',lat:33.2,lon:130.3333333333,file:'heritage-1484-mietsu-01.jpg',source:'File:Mietsu_Naval_Dock_view_central.jpg',credit:'照片：三重津海軍所跡'},
      {number:'#80',label:'舊哥拉巴住宅',lat:32.7333333333,lon:129.8666666667,file:'heritage-1484-glover-01.jpg',source:'File:Inside_of_former_Glover_house_-_panoramio.jpg',credit:'照片：舊哥拉巴住宅客用寢室'},
      {number:'#81',label:'三角西港',lat:32.6166666667,lon:130.45,file:'heritage-1484-misumi-01.jpg',source:'File:Misumi-west_port_1.jpg',credit:'照片：三角西港'},
      {number:'#82',label:'舊集成館',lat:31.61722222,lon:130.57694444,file:'heritage-1484-shuseikan-01.jpg',source:'File:Shoko_Shuseikan.jpg',credit:'照片：尚古集成館'},
    ];
    const site=HERITAGE_DATA.sites.find(item=>item.id==='1484')!;
    const rawSite=(heritageRaw.sites as {id:string;places:{label:string;lat:number;lon:number;photo?:{url:string;sourceUrl:string;creditLine?:string}}[]}[]).find(item=>item.id==='1484')!;
    let sequence=0;
    const numbers=new Map<string,string>();
    for(const item of HERITAGE_DATA.sites)for(const place of item.places)numbers.set(`${item.id}:${item.places.indexOf(place)}`,String(++sequence).padStart(2,'0'));
    for(const item of replacements){
      const index=site.places.findIndex(place=>place.label===item.label);
      const place=site.places[index],raw=rawSite.places.find(candidate=>candidate.label===item.label)!;
      expect(numbers.get(`1484:${index}`)).toBe(item.number.slice(1));
      expect(place).toMatchObject({lat:item.lat,lon:item.lon});
      expect(raw).toMatchObject({lat:item.lat,lon:item.lon});
      expect(place.photo?.url).toBe(`/photos/${item.file}`);
      expect(raw.photo?.url).toBe(`/photos/${item.file}`);
      expect(place.photo?.sourceUrl).toContain(item.source);
      expect(place.photo?.creditLine).toBe(item.credit);
      expect(existsSync(`public/photos/${item.file}`)).toBe(true);
      mountHeritage(root,new URLSearchParams(`site=1484&pref=${place.code}&place=${index}`),HERITAGE_DATA);
      const image=root.querySelector<HTMLImageElement>('.wh-detail .wh-photo img')!;
      expect(image.getAttribute('src')).toContain(`/photos/${item.file}`);
      expect(image.getAttribute('src')).not.toContain('article-42-f33f2a9ef6e1.webp');
      const marker=state.markers.find(marker=>marker.options.title.startsWith(item.number)&&marker.options.title.includes(item.label))!;
      expect(marker.popupContent).toContain(item.file);
      expect(marker.popupContent).not.toContain('article-42-f33f2a9ef6e1.webp');
      expect(marker.point).toEqual([item.lat,item.lon]);
    }
    expect(site.places.find(place=>place.label==='萩反射爐')?.photo?.url).toBe('/photos/heritage-1484-hagi-01.jpg');
    expect(site.places.every(place=>place.photo&&!place.photo.url.includes('article-42'))).toBe(true);
    expect(site.photo?.sourceUrl).toContain('File:Gunkanjima.jpg');
    expect(site.photo?.creditLine).toBe('照片：端島（通稱軍艦島）');
  });
  it('pairs every real map pin number with its named component in the side directory',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const rows=Array.from(root.querySelectorAll<HTMLButtonElement>('.wh-place-select'));
    expect(rows).toHaveLength(103);expect(state.markerLayer.layers).toHaveLength(103);
    const numbers=new Set<string>();
    for(const row of rows){
      const site=HERITAGE_DATA.sites.find(item=>item.id===row.dataset.site)!,index=Number(row.dataset.place),place=site.places[index];
      const marker=state.markerLayer.layers.find((item:any)=>item.options.title.includes(place.label)&&item.options.title.includes(site.zh));
      const number=row.textContent?.match(/^#\d+/)?.[0];
      expect(number).toBeTruthy();numbers.add(number!);
      expect(marker?.options.title.startsWith(`${number} · ${site.zh} · `)).toBe(true);
      expect(row.textContent).toContain(place.label);
    }
    expect(numbers.size).toBe(103);
  });
  it('places the component name beside its stable number on the same fixed-coordinate marker',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const marker=state.markerLayer.layers.find((item:any)=>item.options.title.includes('三保松原'))!;
    const summit=state.markerLayer.layers.find((item:any)=>item.options.title.startsWith('#51 ·'))!;
    const site=HERITAGE_DATA.sites.find(item=>item.id==='1418')!,place=site.places.find(item=>item.label==='三保松原')!;
    expect(marker.options.icon.html).toContain(`class="wh-place-label" aria-hidden="true">${place.label}</span>`);
    expect(summit.options.icon.html).toContain('class="wh-marker-leader"');
    expect(marker.options.icon.html).toContain('aria-hidden="true">');
    expect(marker.options.icon.iconSize).toEqual([32,32]);expect(marker.options.icon.iconAnchor).toEqual([16,16]);
    expect(state.map.on).toHaveBeenCalledWith('zoomend moveend',expect.any(Function));
  });
  it.each([
    ['1193','知床已登錄陸海域','#42','click',false],
    ['1574','西表島已登錄森林區','#90','Enter',true],
  ] as const)('uses a two-step numbered summary and returns to the same natural-heritage pin for %s',(id,label,number,input,fullscreen)=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const site=HERITAGE_DATA.sites.find(item=>item.id===id)!;
    const marker=state.markers.find(item=>item.options.title.startsWith(number)&&item.options.title.includes(label))!;
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    if(fullscreen)toggle.click();
    if(input==='click')marker.handlers.click();else marker.handlers.keydown({originalEvent:{key:'Enter'}});
    expect(state.map.setView).toHaveBeenCalledWith(marker.point,11,{animate:false});
    expect(marker.popupOpen).toBe(true);expect(marker.popupContent).toContain(number);expect(marker.popupContent).toContain(site.zh);expect(marker.popupContent).toContain(site.summary);
    expect(root.querySelector<HTMLElement>('.wh-detail-dialog')?.hidden).toBe(true);
    const popup=popupFor(marker);popup.querySelector<HTMLButtonElement>('.wh-popup-detail')!.click();
    const dialog=root.querySelector<HTMLElement>('.wh-detail-dialog')!,article=dialog.querySelector<HTMLElement>('.wh-detail')!;
    expect(dialog.hidden).toBe(false);expect(frame.contains(dialog)).toBe(true);expect(document.body.classList.contains('wh-detail-open')).toBe(true);
    expect(article.dataset.site).toBe(id);expect(article.textContent).toContain(site.officialName);expect(article.textContent).toContain(site.summary);expect(article.textContent).toContain(`列入年份：${site.year}`);
    expect(article.querySelectorAll('.wh-place-links li')).toHaveLength(site.places.length);
    expect(article.querySelector<HTMLAnchorElement>('.wh-source')?.href).toBe(site.url);
    expect(article.querySelector('.wh-return-map')?.textContent).toContain(number);
    expect(document.activeElement).toBe(dialog.querySelector('.wh-dialog-close'));
    article.querySelector<HTMLButtonElement>('.wh-return-map')!.click();
    expect(dialog.hidden).toBe(true);expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,11,{animate:false});
    expect(marker.popupOpen).toBe(false);expect(state.map.closePopup).toHaveBeenCalled();expect(document.body.classList.contains('wh-detail-open')).toBe(false);expect(frame.classList.contains('is-fullscreen')).toBe(fullscreen);
    popup.remove();const reopened=popupFor(marker);reopened.querySelector<HTMLButtonElement>('.wh-popup-detail')!.click();
    expect(dialog.hidden).toBe(false);expect(dialog.querySelector('.wh-detail')?.getAttribute('data-site')).toBe(id);
    state.map.setView.mockClear();
    root.querySelector<HTMLButtonElement>('.wh-dialog-close')!.click();
    expect(document.body.classList.contains('wh-detail-open')).toBe(false);
    expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,11,{animate:false});
    expect(marker.popupOpen).toBe(false);
    if(fullscreen)toggle.click();
  });
  it('returns from the heritage map to the same detail view with the saved map center',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    state.map.getCenter=()=>({lat:35,lng:138});
    const marker=state.markers[0];marker.handlers.click();
    popupFor(marker).querySelector<HTMLButtonElement>('.wh-popup-detail')!.click();
    const dialog=root.querySelector<HTMLElement>('.wh-detail-dialog')!;
    expect(history.state.heritageDialog).toContain(':');
    state.map.setView.mockClear();
    dialog.querySelector<HTMLButtonElement>('.wh-dialog-close')!.click();
    expect(state.map.setView).toHaveBeenLastCalledWith([35,138],10,{animate:false});
    marker.openPopup();
    popupFor(marker).querySelector<HTMLButtonElement>('.wh-popup-detail')!.click();
    dialog.querySelector<HTMLButtonElement>('.wh-return-map')!.click();
    expect(history.state.heritageMap).toContain(':');
    history.pushState({heritageDialog:history.state.heritageMap},'',location.href);
    window.dispatchEvent(new PopStateEvent('popstate',{state:history.state}));
    expect(dialog.hidden).toBe(false);
    expect(state.map.setView).toHaveBeenLastCalledWith(state.markers[0].point,11,{animate:false});
  });
  it('keeps heritage full details limited to the selected site and contains detail scrolling',()=>{
    mountHeritage(root,new URLSearchParams(),HERITAGE_DATA);
    const marker=state.markers[0],popup=popupFor(marker);
    marker.handlers.click();popup.querySelector<HTMLButtonElement>('.wh-popup-detail')!.click();
    const dialog=root.querySelector<HTMLElement>('.wh-detail-dialog')!;
    expect(dialog.querySelectorAll('.wh-detail')).toHaveLength(1);
    expect(dialog.querySelector('.wh-directory')).toBeNull();
    const css=readFileSync('src/heritage.css','utf8');
    expect(css).toContain('.wh-dialog-detail{overflow:auto;overscroll-behavior:contain;');
    expect(css).toContain('body.wh-detail-open{overflow:hidden!important;overscroll-behavior:none}');
    root.querySelector<HTMLButtonElement>('.wh-dialog-close')!.click();
    expect(document.body.classList.contains('wh-detail-open')).toBe(false);
  });
  it('shows the same numbered summary path for cultural markers and lists map-return buttons in full details',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    const cultural=state.markers.find(item=>item.options.title.includes('三保松原'))!;
    cultural.handlers.click();
    expect(cultural.popupContent).toContain('三保松原');expect(cultural.popupContent).toContain('查看完整');
    expect(root.querySelector<HTMLElement>('.wh-detail-dialog')?.hidden).toBe(true);
    root.querySelector<HTMLButtonElement>('.wh-place-select[data-site="1418"][data-place="1"]')!.click();
    expect(root.querySelector<HTMLElement>('.wh-detail-dialog')?.hidden).toBe(true);
    expect(root.querySelector('.wh-detail')?.textContent).toContain('三保松原');
    expect(root.querySelector('.wh-detail .wh-return-map')?.textContent).toContain('#');
    expect(root.querySelectorAll('.wh-detail .wh-place-locate').length).toBeGreaterThan(0);
  });
  it('focuses the matching Shirakami-Sanchi pin under both Aomori and Akita',()=>{
    const site=HERITAGE_DATA.sites.find(item=>item.id==='663')!,place=site.places[0];
    for(const code of ['02','05']){
      mountHeritage(root,new URLSearchParams(`site=663&pref=${code}`),HERITAGE_DATA);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain('青森縣／秋田縣');
      select('.wh-pref',code);
      const marker=state.markerLayer.layers.find((item:any)=>item.options.title.includes('白神山地'))!;
      state.map.getZoom.mockReturnValue(15);marker.handlers.click();
      expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,15,{animate:false});
      expect(marker.popupOpen).toBe(true);
      expect(new URLSearchParams(location.search).get('pref')).toBe(code);
      expect(root.querySelector('.wh-detail .wh-place-links li')?.textContent).toContain('青森縣／秋田縣');
    }
  });
  it('focuses the exact numbered place and shows its Google Maps link',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    state.map.getZoom.mockReturnValue(15);
    const marker=state.markers.find(m=>m.options.title.includes('三保松原'))!,site=fixture.sites.find(s=>s.id==='1418')!,place=site.places[1];
    marker.handlers.click();
    expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,15,{animate:false});
    expect(marker.popupContent).toContain(site.zh);
    const number=marker.options.title.match(/^#\d+/)?.[0];
    expect(number).toBeTruthy();
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${number} · ${site.zh} · ${place.label}`);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`);
    const link=root.querySelector<HTMLAnchorElement>('.wh-google-map')!;
    expect(new URL(link.href).searchParams.get('query')).toBe(`${place.lat},${place.lon}`);
  });
  it('focuses a marker without resetting the chosen zoom, including in fullscreen, and shows its number and name',()=>{
    vi.spyOn(window,'scrollTo').mockImplementation(()=>undefined);
    mountHeritage(root,new URLSearchParams(),fixture);
    const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
    const marker=state.markers.find(m=>m.options.title.includes('三保松原'))!;
    state.map.getZoom.mockReturnValue(15);
    toggle.click();
    marker.handlers.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(state.map.getZoom()).toBe(15);
    expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,15,{animate:false});
    expect(marker.popupOpen).toBe(true);expect(marker.popupContent).toContain('三保松原');
    expect(root.querySelector('.wh-marker-readout')?.parentElement).toBe(frame);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(marker.options.title.match(/^#\d+/)?.[0]);
    expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain('三保松原');
    expect(marker.element.classList.contains('is-selected')).toBe(true);
    toggle.click();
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
    expect(state.markerLayer.layers).toHaveLength(5);
  });
  it('filters markers and list together and explicitly shows no-site county rather than assigning a nearby site',()=>{
    mountHeritage(root,new URLSearchParams(),fixture);
    select('.wh-kind','natural');expect(root.querySelectorAll('.wh-site-select')).toHaveLength(1);expect(state.markerLayer.layers).toHaveLength(1);
    select('.wh-pref','20');expect(root.querySelectorAll('.wh-place-select')).toHaveLength(0);expect(state.markerLayer.layers).toHaveLength(0);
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
    const toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!,markers=[...state.markerLayer.layers];
    const moves=state.map.fitBounds.mock.calls.length;
    toggle.focus();toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(true);
    expect(toggle.textContent?.trim()).toBe('');expect(toggle.getAttribute('aria-label')).toBe('退出全螢幕');expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.querySelectorAll('svg')).toHaveLength(2);
    expect(toggle.getAttribute('aria-controls')).toBe(mapElement?.id);
    expect(state.map.invalidateSize).toHaveBeenCalledWith({pan:true});
    expect(state.mapOptions).toMatchObject({scrollWheelZoom:true,minZoom:3,maxZoom:18});
    expect(state.map.scrollWheelZoom.disable).not.toHaveBeenCalled();
    expect(root.querySelector('.wh-filter-panel')?.hasAttribute('inert')).toBe(true);
    toggle.click();
    expect(frame.classList.contains('is-fullscreen')).toBe(false);expect(toggle.textContent?.trim()).toBe('');expect(toggle.getAttribute('aria-label')).toBe('全螢幕');
    expect(toggle.querySelectorAll('svg')).toHaveLength(2);
    expect(root.querySelector('.wh-map')).toBe(mapElement);expect(state.markerLayer.layers).toEqual(markers);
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
    function expectChosen(site:typeof fixture.sites[number],place:typeof site.places[number],marker:any,zoom:number){
      const heading=root.querySelector<HTMLElement>('.wh-detail-title')!,frame=root.querySelector<HTMLElement>('.wh-map-frame')!;
      expect(frame.classList.contains('is-fullscreen')).toBe(true);
      expect(root.querySelector('.wh-fullscreen')?.getAttribute('aria-pressed')).toBe('true');
      expect(document.body.style.position).toBe('fixed');
      expect(root.querySelector('.wh-reading')?.hasAttribute('inert')).toBe(true);
      expect(root.querySelector('.wh-detail')?.getAttribute('data-site')).toBe(site.id);expect(heading.textContent).toBe(site.zh);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
      expect(new URLSearchParams(location.search).get('site')).toBe(site.id);expect(new URLSearchParams(location.search).get('pref')).toBe(place.code);
      expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,zoom,{animate:false});
      expect(marker.popupOpen).toBe(true);expect(marker.popupContent).toContain(site.zh);
      expect(state.markerLayer.layers.filter((marker:any)=>marker.element.classList.contains('is-selected')).map((marker:any)=>marker.point)).toEqual([[place.lat,place.lon]]);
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
      state.map.getZoom.mockReturnValue(15);
      if(input==='click')marker.handlers.click();else marker.handlers.keydown({originalEvent:{key:'Enter'}});
      expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(document.body.style.position).toBe('fixed');expect(state.map.setView).toHaveBeenLastCalledWith(marker.point,15,{animate:false});
      expect(marker.popupOpen).toBe(true);expect(marker.popupContent).toContain(site.zh);
      expect(root.querySelector('.wh-selected-place')?.textContent).toContain(place.label);
      expect(root.querySelector('.wh-marker-readout-label')?.textContent).toContain(`${site.zh} · ${place.label}`);
    });
    it.each(['668','1418'])('keeps every marker in fullscreen while selecting site %s',id=>{
      mountHeritage(root,new URLSearchParams(),fixture);
      const site=fixture.sites.find(site=>site.id===id)!,place=site.places.at(-1)!;
      const member=state.markers.find(marker=>marker.options.title.includes(place.label))!;
      const frame=root.querySelector<HTMLElement>('.wh-map-frame')!,toggle=root.querySelector<HTMLButtonElement>('.wh-fullscreen')!;
      // Leaflet owns zoom controls; their click changes the mock map, never chooses a site.
      const zoom=document.createElement('button');zoom.className='leaflet-control-zoom-in';zoom.type='button';
      zoom.addEventListener('click',()=>state.map.setView(member.point,12,{animate:false}));frame.querySelector('.wh-map')!.append(zoom);
      toggle.click();zoom.click();expect(state.map.setView).toHaveBeenLastCalledWith(member.point,12,{animate:false});
      state.map.getZoom.mockReturnValue(12);
      expect(frame.classList.contains('is-fullscreen')).toBe(true);expect(document.body.style.position).toBe('fixed');
      member.handlers.click();expectChosen(site,place,member,12);
      expect(state.markerLayer.layers).toHaveLength(fixture.sites.reduce((n,item)=>n+item.places.length,0));
      expect(toggle.getAttribute('aria-pressed')).toBe('true');expect(scroll).not.toHaveBeenCalled();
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
