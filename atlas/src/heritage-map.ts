import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {HERITAGE_DATA, filterHeritageSites, heritageGoogleMapsUrl, heritageKindLabel, heritagePlaceHasPrefecture, heritagePlacePrefectureCodes, type HeritageData, type HeritageSite, type HeritagePlace} from './heritage-data';
import {createHeritageDetails} from './heritage-details';
import {PREFECTURES} from './regions';
import {escapeHtml as esc, icon} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh} from './atlas-map-refresh';
import {bindLeafletUserLocationWithHook,isJapanCoordinate} from './user-location';
import {visibleMountainLabels as visiblePlaceLabels,type MountainLabelCandidate as PlaceLabelCandidate,type MountainLabelSide as PlaceLabelSide,type LabelRect} from './mountain-map-labels';
import {mountSharedBasemapControl} from './shared-basemap-control';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {fitJapanOverview} from './japan-map-standards';
import {createMountLifecycle} from './mount-lifecycle';
import './heritage.css';
import './heritage-fullscreen.css';

const heritagePinsOverlap=(a:LabelRect,b:LabelRect,gap=2)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
export function visibleHeritageLabels(candidates:PlaceLabelCandidate[],viewport:LabelRect,obstacles:LabelRect[]=[]):Map<string,PlaceLabelSide>{
  const placements=visiblePlaceLabels(candidates,viewport,obstacles);
  const selected=candidates.find(candidate=>candidate.selected);
  const ambiguous=candidates.filter(candidate=>selected
    ?candidate.id!==selected.id&&heritagePinsOverlap(candidate.pin,selected.pin)
    :candidates.some(other=>other.id!==candidate.id&&heritagePinsOverlap(candidate.pin,other.pin)));
  for(const candidate of ambiguous)placements.delete(candidate.id);
  return placements;
}
export function layoutHeritageMarkers(candidates:{id:string;pin:LabelRect;selected:boolean}[],obstacles:LabelRect[]=[],viewport?:LabelRect):Map<string,{x:number;y:number}>{
  const ordered=[...candidates].sort((a,b)=>a.id.localeCompare(b.id)),remaining=new Set(ordered.map(candidate=>candidate.id));
  const offsets=new Map<string,{x:number;y:number}>();
  for(const seed of ordered){
    if(!remaining.delete(seed.id))continue;
    const cluster=[seed];
    for(let index=0;index<cluster.length;index++)for(const candidate of ordered){
      if(remaining.has(candidate.id)&&heritagePinsOverlap(cluster[index].pin,candidate.pin)){remaining.delete(candidate.id);cluster.push(candidate);}
    }
    if(cluster.length<2)continue;
    const center=cluster.find(candidate=>candidate.selected)??cluster[0];
    offsets.set(center.id,{x:0,y:0});
    const satellites=cluster.filter(candidate=>candidate.id!==center.id).sort((a,b)=>a.id.localeCompare(b.id));
    const centerX=(center.pin.left+center.pin.right)/2,centerY=(center.pin.top+center.pin.bottom)/2;
    const radius=Math.max(center.selected?125:52,satellites.length*5.2);
    satellites.forEach((candidate,index)=>{
      const angle=-Math.PI/2+2*Math.PI*index/satellites.length;
      offsets.set(candidate.id,{x:centerX+radius*Math.cos(angle)-(candidate.pin.left+candidate.pin.right)/2,y:centerY+radius*Math.sin(angle)-(candidate.pin.top+candidate.pin.bottom)/2});
    });
  }
  if(viewport){
    const fixed=ordered.filter(candidate=>candidate.selected||(!offsets.has(candidate.id)&&!obstacles.some(other=>heritagePinsOverlap(candidate.pin,other)))).map(candidate=>candidate.pin);
    const occupied=[...obstacles,...fixed];
    for(const candidate of ordered){
      const preferred=offsets.get(candidate.id)??{x:0,y:0},p=candidate.pin;
      if(candidate.selected||(!offsets.has(candidate.id)&&!obstacles.some(other=>heritagePinsOverlap(p,other))))continue;
      if(p.right<viewport.left-140||p.left>viewport.right+140||p.bottom<viewport.top-140||p.top>viewport.bottom+140)continue;
      let found=false;
      for(let ring=0;ring<=12&&!found;ring++)for(let dx=-ring;dx<=ring&&!found;dx++)for(let dy=-ring;dy<=ring&&!found;dy++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==ring)continue;
        const x=preferred.x+dx*36,y=preferred.y+dy*36,rect={left:p.left+x,top:p.top+y,right:p.right+x,bottom:p.bottom+y};
        if(rect.left<viewport.left||rect.right>viewport.right||rect.top<viewport.top||rect.bottom>viewport.bottom||occupied.some(other=>heritagePinsOverlap(rect,other)))continue;
        offsets.set(candidate.id,{x,y});found=true;
      }
      if(!found)offsets.set(candidate.id,preferred);
      const placed=offsets.get(candidate.id)!;
      occupied.push({left:p.left+placed.x,top:p.top+placed.y,right:p.right+placed.x,bottom:p.bottom+placed.y});
    }
  }
  return offsets;
}
const markerOffsetState=new WeakMap<HTMLElement,{base:string;x:number;y:number;composed:string}>();
export function heritageOriginalPin(bounds:LabelRect,currentTransform:string,previous:{x:number;y:number;composed:string}|undefined):LabelRect{
  if(!previous||currentTransform!==previous.composed)return bounds;
  return {left:bounds.left-previous.x,top:bounds.top-previous.y,right:bounds.right-previous.x,bottom:bounds.bottom-previous.y};
}
function applyHeritageMarkerOffset(element:HTMLElement,offset:{x:number;y:number}){
  const previous=markerOffsetState.get(element),current=element.style.transform;
  const base=previous&&current===previous.composed?previous.base:current;
  const composed=offset.x||offset.y?`${base}${base?' ':''}translate(${offset.x}px, ${offset.y}px)`:base;
  if(current!==composed)element.style.transform=composed;
  markerOffsetState.set(element,{base,x:offset.x,y:offset.y,composed:element.style.transform});
  const svg=element.querySelector<SVGSVGElement>('.wh-marker-leader');
  if(!svg)return;
  svg.style.display=offset.x||offset.y?'block':'none';
  const extent=Math.ceil(Math.max(48,Math.abs(offset.x)+16,Math.abs(offset.y)+16)+8);
  svg.style.left=`${16-extent}px`;svg.style.top=`${16-extent}px`;svg.style.width=`${extent*2}px`;svg.style.height=`${extent*2}px`;
  svg.setAttribute('viewBox',`${16-extent} ${16-extent} ${extent*2} ${extent*2}`);
  for(const line of Array.from(svg.querySelectorAll('line'))){
    line.setAttribute('x1',String(16-offset.x));line.setAttribute('y1',String(16-offset.y));line.setAttribute('x2','16');line.setAttribute('y2','16');
  }
}

const mounted=new WeakMap<HTMLElement,()=>void>();
function heritagePopup(site:HeritageSite,place:HeritagePlace,number:string):string{
  const prefectures=heritagePlacePrefectureCodes(place).map(code=>PREFECTURES.find(item=>item.code===code)?.zh).filter(Boolean).join('／');
  const isHagi=site.id==='1484'&&place.label==='萩反射爐';
  const headingTitle=isHagi?place.label:site.zh,headingContext=isHagi?`${site.zh} · `:'';
  const photo=place.photo??site.photo,photoSrc=photo?.url.startsWith('/photos/')&&!photo.url.split('/').includes('..')&&!/[\\\u0000-\u001f]/.test(photo.url)?import.meta.env.BASE_URL+photo.url.slice(1):'';
  const photoMarkup=photoSrc&&photo?.alt?`<img class="wh-popup-thumbnail" src="${esc(photoSrc)}" alt="${esc(photo.alt)}"${photo.width?` width="${photo.width}"`:''}${photo.height?` height="${photo.height}"`:''} loading="lazy" decoding="async">`:'';
  const photoCaption=photoMarkup&&photo?.creditLine?`<p class="wh-popup-photo-caption">${esc(photo.creditLine)}</p>`:'';
  const heading=photoMarkup?`<div class="wh-popup-heading">${photoMarkup}<div><h3>${esc(headingTitle)}</h3><p class="wh-popup-place">${esc(headingContext)}${esc(prefectures)} · ${esc(place.label)}</p></div>${photoCaption}</div>`:`<h3>${esc(headingTitle)}</h3><p class="wh-popup-place">${esc(headingContext)}${esc(prefectures)} · ${esc(place.label)}</p>`;
  return `<article class="wh-map-popup"><p class="wh-popup-number">#${number} · ${esc(heritageKindLabel(site.kind))}</p>${heading}<p class="wh-popup-summary">${esc(site.summary)}</p><button type="button" class="wh-popup-detail">查看完整世界遺產資料</button><a href="${heritageGoogleMapsUrl(place)}" target="_blank" rel="noopener noreferrer">Google 地圖定位 ↗</a></article>`;
}
export function mountHeritage(root:HTMLElement,params:URLSearchParams,data:HeritageData=HERITAGE_DATA):void {
  mounted.get(root)?.();
  const lifecycle=createMountLifecycle();
  let kind=params.get('kind')==='natural'?'natural':params.get('kind')==='cultural'?'cultural':'all';
  let pref=PREFECTURES.some(p=>p.code===params.get('county'))?params.get('county')!:'';
  const arrivalPref=params.get('pref');
  let order=params.get('order')==='late'?'late':'early';
  let selected=data.sites.find(site=>site.id===params.get('site'));
  const requestedComponent=params.has('place')?selected?.places[Number(params.get('place'))]:undefined;
  const component=requestedComponent&&(!arrivalPref||heritagePlaceHasPrefecture(requestedComponent,arrivalPref))?requestedComponent:undefined;
  let selectedPlace=component??selected?.places.find(place=>heritagePlaceHasPrefecture(place,arrivalPref??''))??selected?.places[0];
  let selectedPrefCode=selectedPlace&&arrivalPref&&heritagePlaceHasPrefecture(selectedPlace,arrivalPref)?arrivalPref:selectedPlace?.code??'';
  // A foreign county query never assigns that county to the selected property.
  if(selected && arrivalPref && !selected.places.some(place=>heritagePlaceHasPrefecture(place,arrivalPref))) {selected=undefined;selectedPlace=undefined;}
  root.innerHTML=`<section class="wh-page" aria-labelledby="wh-title">
    <div class="wh-heading"><div><h1 id="wh-title">日本世界遺產地圖</h1></div></div>
    <details class="wh-filter-panel"><summary>${icon('filter',18)}<span>篩選與顯示</span></summary><div class="wh-controls"><label>遺產類別<select class="wh-kind"><option value="all">全部遺產</option><option value="cultural">文化遺產</option><option value="natural">自然遺產</option></select></label>
    <label>都道府縣<select class="wh-pref"><option value="">全日本</option>${PREFECTURES.map(p=>`<option value="${p.code}">${esc(p.zh)}</option>`).join('')}</select></label>
    <label>排列<select class="wh-order"><option value="early">按列入年份（由早到近）</option><option value="late">按列入年份（由近到早）</option></select></label><button type="button" class="wh-reset">日本全圖</button></div></details>
    <p class="wh-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <div class="wh-workspace"><div class="wh-map-column"><div class="wh-map-frame"><div class="wh-map-scroll-rail wh-map-scroll-rail-left atlas-map-scroll-rail" aria-hidden="true"></div><div class="wh-map-scroll-rail wh-map-scroll-rail-right atlas-map-scroll-rail" aria-hidden="true"></div><div class="wh-basemap-host"></div>${atlasMapRefreshMarkup()}<button type="button" class="atlas-user-location wh-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><div class="wh-map" id="wh-interactive-map" role="region" aria-label="日本世界遺產互動地圖" aria-describedby="wh-map-help"></div>
    <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="wh-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button>
    <p class="wh-marker-readout" role="status" aria-live="polite" aria-atomic="true" hidden><span class="wh-marker-readout-label"></span><a class="wh-google-map" target="_blank" rel="noopener noreferrer">Google 地圖定位 ↗</a></p>
    <div class="wh-detail-dialog" hidden role="dialog" aria-modal="true" aria-label="世界遺產詳細資料"><div class="wh-detail-dialog-panel"><button type="button" class="wh-dialog-close" aria-label="關閉世界遺產詳細資料">關閉</button><section class="wh-dialog-detail" aria-label="世界遺產詳細資料"></section></div></div>
    </div>
    <p class="wh-note" id="wh-map-help"><span class="wh-legend-cultural">● 文化遺產</span> <span class="wh-legend-natural">● 自然遺產</span> <span>密集標記以引線分散顯示，定位仍使用原座標。</span></p></div>
    <div class="wh-reading"><section class="wh-selection" aria-label="選取遺產詳情" hidden></section>
    <section class="wh-directory" aria-labelledby="wh-list-title"><h2 id="wh-list-title">遺產文字目錄</h2><ul class="wh-list"></ul></section></div></div>
    <p class="wh-note wh-data-note atlas-map-note">資料：UNESCO 世界遺產名錄${data.asOf?` · 更新至 ${esc(data.asOf)}`:''}。列入年份為首次列入名錄的年份；擴展另列。</p>
    <details class="wh-sources atlas-map-sources"><summary>地圖資料出處與授權</summary>
    <p>遺產名稱、列入年份、標準與構成地點資料來自 <a href="https://data.unesco.org/explore/assets/whc001/export/" target="_blank" rel="noopener noreferrer">UNESCO World Heritage Centre 官方資料集</a>（<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>）。地圖標示實際構成地點的代表座標；廣域自然遺產標為範圍代表點，不冒稱入口。地方細節來源列於各地點資料中。</p>
    <p>底圖可選 OpenStreetMap 道路圖或舊站同一套 OpenFreeMap Positron 道路／地名圖；授權及署名見地圖右下角；照片出處另見各遺產圖說。</p>
    </details></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const kindSelect=get<HTMLSelectElement>('.wh-kind'),prefSelect=get<HTMLSelectElement>('.wh-pref'),sort=get<HTMLSelectElement>('.wh-order');
  kindSelect.value=kind;prefSelect.value=pref;sort.value=order;
  const list=get<HTMLUListElement>('.wh-list'),detail=get<HTMLElement>('.wh-selection'),status=get<HTMLElement>('.wh-status');
  const userLocationButton=get<HTMLButtonElement>('.wh-user-location');
  const unbindMapRefresh=bindAtlasMapRefresh(get<HTMLButtonElement>('.atlas-map-refresh'));
  const markerReadout=get<HTMLElement>('.wh-marker-readout'),markerReadoutLabel=get<HTMLElement>('.wh-marker-readout-label'),googleMapLink=get<HTMLAnchorElement>('.wh-google-map');
  const dialog=get<HTMLElement>('.wh-detail-dialog'),dialogDetail=get<HTMLElement>('.wh-dialog-detail'),dialogClose=get<HTMLButtonElement>('.wh-dialog-close');
  const map=L.map(get<HTMLElement>('.wh-map'),{scrollWheelZoom:true,minZoom:3,maxZoom:18,zoomSnap:0.25,zoomDelta:1});
  const basemap=mountSharedBasemapControl(map,get<HTMLElement>('.wh-basemap-host'),{compact:true});
  const markerLayer=L.layerGroup().addTo(map);
  const markers=new Map<string,L.Marker>();
  const key=(site:HeritageSite,place:HeritagePlace)=>`${site.id}:${site.places.indexOf(place)}`;
  const markerNumbers=new Map<string,string>();let sequence=0;
  let labelFrame=0;
  let activePlaceLabels:HTMLElement[]=[];
  for(const site of data.sites)for(const place of site.places)markerNumbers.set(key(site,place),String(++sequence).padStart(2,'0'));
  const fanOutMarkerIds=new Set(data.sites.flatMap(site=>site.id==='1418'?site.places.filter(place=>place.label.startsWith('忍野八海：')||place.label==='富士山上部區域（山頂代表點）').map(place=>key(site,place)):[]));
  const national=()=>fitJapanOverview(map);
  function updateUrl(){
    const url=new URL(location.href);
    const selectedCounty=selectedPlace&&(selectedPrefCode&&heritagePlaceHasPrefecture(selectedPlace,selectedPrefCode)?selectedPrefCode:selectedPlace.code);
    for(const [name,value] of Object.entries({site:selected?.id??'',pref:selectedCounty??'',county:pref,place:selected&&selectedPlace&&selected.places.filter(p=>heritagePlaceHasPrefecture(p,selectedCounty??'')).length>1?String(selected.places.indexOf(selectedPlace)):'',kind:kind==='all'?'':kind,order:order==='early'?'':order})) {
      if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
    }
    history.replaceState(history.state,'',url);
  }
  function paintSelection(){
    list.querySelectorAll<HTMLButtonElement>('[data-site]').forEach(button=>{
      const active=button.dataset.site===selected?.id && (!button.dataset.place || button.dataset.place===String(selected?.places.indexOf(selectedPlace!)));
      button.setAttribute('aria-pressed',String(active));
    });
    for(const [id,marker] of markers){
      const active=!!selected&&!!selectedPlace&&id===key(selected,selectedPlace);
      marker.getElement()?.classList.toggle('is-selected',active);marker.setZIndexOffset(active?1000:0);
    }
    refreshPlaceLabels();
  }
  function refreshPlaceLabels(){
    if(labelFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(labelFrame);
    const update=()=>{
      labelFrame=0;
      const layoutCandidates:{id:string;pin:LabelRect;selected:boolean}[]=[];
      const elementById=new Map<string,HTMLElement>();
      for(const [id,marker] of markers){
        if(!fanOutMarkerIds.has(id))continue;
        const element=marker.getElement();if(!element)continue;
        const bounds=element.getBoundingClientRect();if(!bounds.width||!bounds.height)continue;
        const previous=markerOffsetState.get(element);
        layoutCandidates.push({id,selected:!!selected&&!!selectedPlace&&id===key(selected,selectedPlace),pin:heritageOriginalPin(bounds,element.style.transform,previous)});
        elementById.set(id,element);
      }
      const mapRect=get<HTMLElement>('.wh-map').getBoundingClientRect();
      const otherPins=Array.from(markers.entries()).filter(([id])=>!fanOutMarkerIds.has(id)).map(([,marker])=>marker.getElement()?.getBoundingClientRect()).filter((bounds):bounds is DOMRect=>!!bounds&&!!bounds.width&&!!bounds.height);
      const markerOffsets=layoutHeritageMarkers(layoutCandidates,otherPins,mapRect.width&&mapRect.height?mapRect:undefined);
      for(const [id,element] of elementById)applyHeritageMarkerOffset(element,markerOffsets.get(id)??{x:0,y:0});
      const showAll=map.getZoom()>=8;
      const selectedId=selected&&selectedPlace?key(selected,selectedPlace):null;
      if(!showAll&&!selectedId){
        for(const label of activePlaceLabels)label.classList.remove('is-visible','is-top','is-right','is-left','is-bottom');
        activePlaceLabels=[];
        return;
      }
      const viewBounds=showAll&&typeof map.getBounds==='function'?map.getBounds().pad(0.15):null;
      const labelById=new Map<string,HTMLElement>();
      const candidates:PlaceLabelCandidate[]=[];
      for(const [id,marker] of markers){
        const isSelected=id===selectedId;
        if(!showAll&&!isSelected)continue;
        if(!isSelected&&viewBounds&&typeof marker.getLatLng==='function'&&!viewBounds.contains(marker.getLatLng()))continue;
        const element=marker.getElement(),placeLabel=element?.querySelector<HTMLElement>('.wh-place-label');
        if(!element||!placeLabel)continue;
        labelById.set(id,placeLabel);
        candidates.push({id,selected:isSelected,pin:element.getBoundingClientRect(),label:placeLabel.getBoundingClientRect()});
      }
      const rect=(element:Element|null):LabelRect|null=>{if(!element)return null;const r=element.getBoundingClientRect();return r.width&&r.height?{left:r.left,top:r.top,right:r.right,bottom:r.bottom}:null;};
      const frame=get<HTMLElement>('.wh-map-frame');
      const obstacles=[...Array.from(frame.querySelectorAll<HTMLElement>('.leaflet-control')),get<HTMLButtonElement>('.wh-fullscreen'),get<HTMLElement>('.wh-marker-readout')].filter(element=>!element.hidden).map(rect).filter((item):item is LabelRect=>Boolean(item));
      const placements=visibleHeritageLabels(candidates,{left:mapRect.left,top:mapRect.top,right:mapRect.right,bottom:mapRect.bottom},obstacles);
      for(const label of activePlaceLabels)label.classList.remove('is-visible','is-top','is-right','is-left','is-bottom');
      const nextActive:HTMLElement[]=[];
      for(const [id,side] of placements){
        const label=labelById.get(id);if(!label)continue;
        label.classList.add('is-visible',`is-${side}`);
        nextActive.push(label);
      }
      activePlaceLabels=nextActive;
    };
    if(typeof requestAnimationFrame==='function')labelFrame=requestAnimationFrame(update);else update();
  }
  function choose(site:HeritageSite,place:HeritagePlace,focus:boolean,preserveMapView=false){
    const frame=get<HTMLElement>('.wh-map-frame');
    const wasFullscreen=!preserveMapView&&focus&&frame.classList.contains('is-fullscreen');
    if(wasFullscreen)get<HTMLButtonElement>('.wh-fullscreen').click();
    selectedPrefCode=pref&&heritagePlaceHasPrefecture(place,pref)?pref:selected?.id===site.id&&selectedPrefCode&&heritagePlaceHasPrefecture(place,selectedPrefCode)?selectedPrefCode:place.code;
    selected=site;selectedPlace=place;
    detail.replaceChildren(detailsForMap(site,selectedPrefCode,place));
    const placePrefectures=heritagePlacePrefectureCodes(place).map(code=>PREFECTURES.find(p=>p.code===code)?.zh).filter(Boolean).join('／');
    detail.prepend(Object.assign(document.createElement('p'),{className:'wh-selected-place',textContent:`目前定位：${placePrefectures} · ${place.label}`}));
    detail.hidden=false;
    const number=markerNumbers.get(key(site,place))??'??';
    markerReadoutLabel.textContent=`#${number} · ${site.zh} · ${place.label} · ${place.lat.toFixed(5)}, ${place.lon.toFixed(5)}`;
    googleMapLink.href=heritageGoogleMapsUrl(place);markerReadout.hidden=false;
    // Marker selection is informational: never move the view the visitor deliberately framed.
    if(!preserveMapView)map.setView([place.lat,place.lon],Math.max(map.getZoom(),11),{animate:false});
    paintSelection();updateUrl();
    if(focus&&!preserveMapView){
      const heading=detail.querySelector<HTMLElement>('.wh-detail-title')!,doc=root.ownerDocument;
      const reveal=()=>{if(root.contains(heading)){heading.focus({preventScroll:true});(wasFullscreen?detail:heading).scrollIntoView?.({block:wasFullscreen?'start':'nearest'});}};
      // Native fullscreen exits asynchronously; do not scroll to a still-hidden topic.
      if(doc.fullscreenElement===frame){
        const exited=()=>{if(doc.fullscreenElement===frame)return;doc.removeEventListener('fullscreenchange',exited);reveal();};
        doc.addEventListener('fullscreenchange',exited);
      }else reveal();
    }
  }
  function returnToMarker(site:HeritageSite,place:HeritagePlace,closeDialog=false){
    if(closeDialog){
      hideDetailDialog();
      const next={...history.state};delete next.heritageDialog;next.heritageMap=`${site.id}:${site.places.indexOf(place)}`;
      history.pushState(next,'',location.href);
    }
    map.closePopup();
    choose(site,place,false);
    const mapElement=get<HTMLElement>('.wh-map');
    if(!get<HTMLElement>('.wh-map-frame').classList.contains('is-fullscreen')&&window.matchMedia?.('(max-width:760px)').matches)mapElement.scrollIntoView?.({block:'center'});
    mapElement.focus({preventScroll:true});
  }
  function detailsForMap(site:HeritageSite,prefCode:string,returnPlace:HeritagePlace,inDialog=false):HTMLElement{
    const article=createHeritageDetails(site,prefCode,false,returnPlace);
    const numberFor=(place:HeritagePlace)=>markerNumbers.get(key(site,place))??'??';
    const title=article.querySelector<HTMLElement>('.wh-detail-title');
    let after:HTMLElement|null=title;
    if(title&&site.id==='1484'&&returnPlace.label==='萩反射爐'){
      title.textContent=`#${numberFor(returnPlace)} · ${returnPlace.label}`;
      const context=document.createElement('p');context.className='wh-meta wh-selected-property';context.textContent=`所屬世界遺產：${site.zh}`;
      title.after(context);after=context;
    }
    const back=document.createElement('button');back.type='button';back.className='wh-return-map';back.textContent=`返回地圖上的 #${numberFor(returnPlace)} · ${returnPlace.label}`;
    back.addEventListener('click',()=>returnToMarker(site,returnPlace,inDialog));
    after?.after(back);
    article.querySelectorAll<HTMLElement>('.wh-place-links li').forEach((row,index)=>{
      const place=site.places[index];if(!place)return;
      const locate=document.createElement('button');locate.type='button';locate.className='wh-place-locate';locate.textContent=`地圖定位 #${numberFor(place)}`;
      locate.addEventListener('click',()=>returnToMarker(site,place,inDialog));row.append(locate);
    });
    return article;
  }
  function hideDetailDialog(){
    if(dialog.hidden)return;
    dialog.hidden=true;dialogDetail.replaceChildren();
    document.body.classList.remove('wh-detail-open');
  }
  let dialogSnapshot:{center:L.LatLng;zoom:number;x:number;y:number}|undefined;
  function closeDetailDialog(){
    if(dialog.hidden)return;
    hideDetailDialog();
    const snapshot=dialogSnapshot;dialogSnapshot=undefined;
    if(snapshot){
      map.closePopup();map.setView(snapshot.center,snapshot.zoom,{animate:false});
      if(window.matchMedia?.('(max-width:760px)').matches)get<HTMLElement>('.wh-map').scrollIntoView?.({block:'center',behavior:'smooth'});
      else window.scrollTo(snapshot.x,snapshot.y);
    }else if(selected&&selectedPlace)returnToMarker(selected,selectedPlace);
  }
  const clearDialogHistory=()=>{
    if(!history.state?.heritageDialog)return;
    const next={...history.state};delete next.heritageDialog;
    history.replaceState(next,'',location.href);
  };
  const dismissDialog=()=>{clearDialogHistory();closeDetailDialog();};
  function chooseMarker(site:HeritageSite,place:HeritagePlace,marker:L.Marker){
    choose(site,place,false);
    marker.openPopup();
  }
  function dialogKeydown(event:KeyboardEvent){
    if(dialog.hidden||!root.isConnected)return;
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismissDialog();return;}
    if(event.key==='Tab'){
      const focusable=Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]'));
      const first=focusable[0],last=focusable.at(-1);
      if(first&&last&&(event.shiftKey?document.activeElement===first:document.activeElement===last)){
        event.preventDefault();(event.shiftKey?last:first).focus();
      }
    }
  }
  dialogClose.addEventListener('click',dismissDialog);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dismissDialog();});
  document.addEventListener('keydown',dialogKeydown);
  // Leaflet can replace popup content when reopening it; delegation survives that replacement.
  const openDialog=(site:HeritageSite,place:HeritagePlace,recordHistory=true)=>{
    const center=typeof map.getCenter==='function'?map.getCenter():undefined;
    dialogSnapshot=center?{center:L.latLng(center.lat,center.lng),zoom:map.getZoom(),x:window.scrollX,y:window.scrollY}:undefined;
    if(recordHistory)history.pushState({...history.state,heritageDialog:`${site.id}:${site.places.indexOf(place)}`},'',location.href);
    dialogDetail.replaceChildren(detailsForMap(site,selectedPrefCode,place,true));
    dialogDetail.scrollTop=0;dialog.hidden=false;document.body.classList.add('wh-detail-open');dialogClose.focus({preventScroll:true});
  };
  const onHeritageHistory=()=>{
    const value=history.state?.heritageDialog;
    if(typeof value==='string'){
      const [siteId,indexText]=value.split(':');const site=data.sites.find(item=>item.id===siteId);const index=Number(indexText);const place=site?.places[index];
      if(site&&place)openDialog(site,place,false);
    }else if(!dialog.hidden)closeDetailDialog();
  };
  window.addEventListener('popstate',onHeritageHistory);
  const openPopupDetail=(event:MouseEvent)=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('.wh-popup-detail');
    if(!button||!root.contains(button)||!selected||!selectedPlace)return;
    openDialog(selected,selectedPlace);
  };
  root.addEventListener('click',openPopupDetail,true);
  function render(fit=true){
    const sites=filterHeritageSites(data,kind,pref,order);
    markerLayer.clearLayers();markers.clear();list.replaceChildren();
    const points:HeritagePlace[]=[];
    for(const site of sites){
      const row=document.createElement('li');row.className='wh-list-item';
      const button=document.createElement('button');button.type='button';button.className='wh-site-select';button.dataset.site=site.id;
      button.textContent=`${site.zh} · ${heritageKindLabel(site.kind)} · 列入年份：${site.year}`;
      const places=site.places.filter(place=>!pref||heritagePlaceHasPrefecture(place,pref));
      button.addEventListener('click',()=>choose(site,places.find(place=>place===selectedPlace)??places[0],true));row.append(button);
      const localList=document.createElement('ul');localList.className='wh-local-list';
      for(const place of places){
        points.push(place);
        const local=document.createElement('li'),pick=document.createElement('button');pick.type='button';pick.dataset.site=site.id;pick.dataset.place=String(site.places.indexOf(place));pick.className='wh-place-select';
        const placePrefectures=heritagePlacePrefectureCodes(place).map(code=>PREFECTURES.find(p=>p.code===code)?.zh).filter(Boolean).join('／');
        const number=markerNumbers.get(key(site,place))??'??';
        const leader=fanOutMarkerIds.has(key(site,place))?'<svg class="wh-marker-leader" aria-hidden="true"><line class="wh-marker-leader-outline"/><line class="wh-marker-leader-stroke"/></svg>':'';
        pick.textContent=`#${number} · ${placePrefectures} · ${place.label}`;
        pick.addEventListener('click',()=>choose(site,place,true));local.append(pick);localList.append(local);
        const marker=L.marker([place.lat,place.lon],{keyboard:true,title:`#${number} · ${site.zh} · ${placePrefectures} · ${place.label}`,alt:`#${number} · ${site.zh} · ${placePrefectures} · ${place.label}`,
          icon:L.divIcon({className:`wh-marker wh-${site.kind}`,html:`${leader}<span aria-hidden="true">${number}</span><span class="wh-place-label" aria-hidden="true">${esc(place.label)}</span>`,iconSize:[32,32],iconAnchor:[16,16]})});
        // Reserve the top edge for the map's fullscreen control and its touch target.
        marker.bindPopup(heritagePopup(site,place,number),{maxWidth:340,minWidth:230,autoPan:true,keepInView:true,autoPanPaddingTopLeft:[5,80],autoPanPaddingBottomRight:[56,8]});
        marker.on('click',()=>chooseMarker(site,place,marker));
        marker.on('keydown',event=>{
          const original=(event as L.LeafletKeyboardEvent).originalEvent;
          if(original.key==='Enter'||original.key===' '){
            L.DomEvent.stop(original);chooseMarker(site,place,marker);
          }
        });
        markers.set(key(site,place),marker);markerLayer.addLayer(marker);
      }
      row.append(localList);list.append(row);
    }
    if(!sites.length){const empty=document.createElement('li');empty.className='wh-empty';empty.textContent=data.sites.length?'此篩選沒有已列入名錄的世界遺產。':'世界遺產資料準備中。';list.append(empty);}
    status.textContent=`${sites.length} 項遺產 · ${points.length} 個代表地點${selected&&!sites.includes(selected)?' · 目前選取的遺產不在此篩選內':''}`;
    if(fit){if(points.length)map.fitBounds(L.latLngBounds(points.map(p=>L.latLng(p.lat,p.lon))),{padding:[25,25],maxZoom:10,animate:false});else national();}
    paintSelection();updateUrl();
  }
  kindSelect.addEventListener('change',()=>{kind=kindSelect.value;render();});
  prefSelect.addEventListener('change',()=>{pref=prefSelect.value;render();});
  // Sort changes only list order. Keep the current county, details, view and focused control.
  sort.addEventListener('change',()=>{order=sort.value;render(false);});
  get<HTMLButtonElement>('.wh-reset').addEventListener('click',national);
  const recenterSelectedPlace=()=>{if(!selected||!selectedPlace)return;map.closePopup();map.setView([selectedPlace.lat,selectedPlace.lon],map.getZoom(),{animate:false});};
  const mapElement=get<HTMLElement>('.wh-map');
  const onPopupCloseButton=(event:MouseEvent)=>{const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;event.preventDefault();event.stopPropagation();map.closePopup();window.requestAnimationFrame(recenterSelectedPlace);};
  mapElement.addEventListener('click',onPopupCloseButton,true);
  map.on('click',recenterSelectedPlace);
  map.on('zoomend moveend',refreshPlaceLabels);
  render(pref!==''||kind!=='all');if(selected&&selectedPlace)choose(selected,selectedPlace,false);else if(!pref&&kind==='all')national();
  const frame=get<HTMLElement>('.wh-map-frame');
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const unbindUserLocation=bindLeafletUserLocationWithHook(userLocationButton,map,position=>{
    if(!isJapanCoordinate(position))basemap.setMode('streets');
  });
  const stopFullscreen=bindAtlasFullscreen(frame,get<HTMLButtonElement>('.wh-fullscreen'),()=>map.invalidateSize({pan:true}),()=>map.closePopup());
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;
  resize?.observe(get('.wh-map'));
  lifecycle.add(()=>{if(labelFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(labelFrame);document.body.classList.remove('wh-detail-open');document.removeEventListener('keydown',dialogKeydown);window.removeEventListener('popstate',onHeritageHistory);root.removeEventListener('click',openPopupDetail,true);mapElement.removeEventListener('click',onPopupCloseButton,true);unbindMapOverlayDismissal();unbindMapRefresh();unbindUserLocation();stopFullscreen();resize?.disconnect();basemap.destroy();map.remove();});
  mounted.set(root,()=>lifecycle.dispose());
}
