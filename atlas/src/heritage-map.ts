import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {HERITAGE_DATA, filterHeritageSites, heritageGoogleMapsUrl, heritageKindLabel, heritagePlaceHasPrefecture, heritagePlacePrefectureCodes, type HeritageData, type HeritageSite, type HeritagePlace} from './heritage-data';
import {createHeritageDetails} from './heritage-details';
import {PREFECTURES} from './regions';
import {escapeHtml as esc, icon} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh} from './atlas-map-refresh';
import {bindLeafletUserLocationWithHook,isJapanCoordinate} from './user-location';
import {visibleMountainLabels as visiblePlaceLabels,type MountainLabelCandidate as PlaceLabelCandidate,type LabelRect} from './mountain-map-labels';
import {mountSharedBasemapControl} from './shared-basemap-control';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {fitJapanOverview} from './japan-map-standards';
import {createMountLifecycle} from './mount-lifecycle';
import {googleMapsStreetViewUrl} from './place-locations-ui';
import {getCachedMarkerLabel,measureMarkerAndLabel,primeLabelSizes,type LabelSizeCache} from './map-label-measure';
import './heritage.css';
import './heritage-fullscreen.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
function heritagePopup(site:HeritageSite,place:HeritagePlace,number:string):string{
  const prefectures=heritagePlacePrefectureCodes(place).map(code=>PREFECTURES.find(item=>item.code===code)?.zh).filter(Boolean).join('／');
  const isHagi=site.id==='1484'&&place.label==='萩反射爐';
  const headingTitle=isHagi?place.label:site.zh,headingContext=isHagi?`${site.zh} · `:'';
  const photo=place.photo??site.photo,photoSrc=photo?.url.startsWith('/photos/')&&!photo.url.split('/').includes('..')&&!/[\\\u0000-\u001f]/.test(photo.url)?import.meta.env.BASE_URL+photo.url.slice(1):'';
  const photoMarkup=photoSrc&&photo?.alt?`<img class="wh-popup-thumbnail" src="${esc(photoSrc)}" alt="${esc(photo.alt)}"${photo.width?` width="${photo.width}"`:''}${photo.height?` height="${photo.height}"`:''} loading="lazy" decoding="async">`:'';
  const photoCaption=photoMarkup&&photo?.creditLine?`<p class="wh-popup-photo-caption">${esc(photo.creditLine)}</p>`:'';
  const heading=photoMarkup?`<div class="wh-popup-heading">${photoMarkup}<div><h3>${esc(headingTitle)}</h3><p class="wh-popup-place">${esc(headingContext)}${esc(prefectures)} · ${esc(place.label)}</p></div>${photoCaption}</div>`:`<h3>${esc(headingTitle)}</h3><p class="wh-popup-place">${esc(headingContext)}${esc(prefectures)} · ${esc(place.label)}</p>`;
  return `<article class="wh-map-popup"><p class="wh-popup-number">#${number} · ${esc(heritageKindLabel(site.kind))}</p><p class="wh-popup-parent">所屬世界遺產：${esc(site.zh)}</p>${heading}<p class="wh-popup-summary">${esc(site.summary)}</p><button type="button" class="wh-popup-detail">查看完整世界遺產資料</button><a href="${heritageGoogleMapsUrl(place)}" target="_blank" rel="noopener noreferrer">Google 地圖定位 ↗</a><a class="wh-street-view" href="${googleMapsStreetViewUrl(place.lat,place.lon)}" target="_blank" rel="noopener noreferrer">附近 360° 街景 ↗</a></article>`;
}
export function mountHeritage(root:HTMLElement,params:URLSearchParams,data:HeritageData=HERITAGE_DATA):void {
  mounted.get(root)?.();
  const lifecycle=createMountLifecycle();
  let kind=params.get('kind')==='natural'?'natural':params.get('kind')==='cultural'?'cultural':'all';
  let pref=PREFECTURES.some(p=>p.code===params.get('county'))?params.get('county')!:'';
  const arrivalPref=params.get('pref');
  let order=params.get('order')==='late'?'late':'early';
  const requestedHeritage=params.get('heritage');
  let siteFilter=data.sites.some(site=>site.id===requestedHeritage)?requestedHeritage!:'';
  let selected=data.sites.find(site=>site.id===params.get('site'));
  const requestedComponent=params.has('place')?selected?.places[Number(params.get('place'))]:undefined;
  const component=requestedComponent&&(!arrivalPref||heritagePlaceHasPrefecture(requestedComponent,arrivalPref))?requestedComponent:undefined;
  let selectedPlace=component??selected?.places.find(place=>heritagePlaceHasPrefecture(place,arrivalPref??''))??selected?.places[0];
  let selectedPrefCode=selectedPlace&&arrivalPref&&heritagePlaceHasPrefecture(selectedPlace,arrivalPref)?arrivalPref:selectedPlace?.code??'';
  // A foreign county query never assigns that county to the selected property.
  if(selected && arrivalPref && !selected.places.some(place=>heritagePlaceHasPrefecture(place,arrivalPref))) {selected=undefined;selectedPlace=undefined;}
  root.innerHTML=`<section class="wh-page" aria-labelledby="wh-title">
    <div class="wh-heading"><div><h1 id="wh-title">日本世界遺產地圖</h1></div></div>
    <div class="wh-workspace"><div class="wh-map-column"><div class="wh-filter-panel"><div class="wh-controls"><div class="wh-primary-filter"><select class="wh-site-filter" aria-label="世界遺產" tabindex="-1">${data.sites.map((site,index)=>`<option value="${esc(site.id)}">${index+1}．${esc(site.zh)} · ${site.places.length} 個景點</option>`).join('')}</select><button type="button" class="wh-site-current" aria-haspopup="listbox" aria-expanded="false" aria-controls="wh-site-options"><span class="wh-current-leading"><span class="wh-current-filter-icon">${icon('filter',18)}</span><span class="wh-current-number" hidden></span></span><span class="wh-filter-current" aria-live="polite"><span class="wh-filter-name"></span><span class="wh-filter-count"></span></span></button><div class="wh-site-options" id="wh-site-options" role="listbox" aria-label="世界遺產" hidden><button type="button" role="option" data-site="" aria-selected="true"><span class="wh-option-number">—</span><span>全部世界遺產</span><span class="wh-option-count">${data.sites.reduce((total,site)=>total+site.places.length,0)} 個景點</span></button>${data.sites.map((site,index)=>`<button type="button" role="option" data-site="${esc(site.id)}" aria-selected="false"><span class="wh-option-number">${index+1}</span><span>${esc(site.zh)}</span><span class="wh-option-count">${site.places.length} 個景點</span></button>`).join('')}</div></div>
    <div class="wh-secondary-controls" hidden><label>遺產類別<select class="wh-kind"><option value="all">全部遺產</option><option value="cultural">文化遺產</option><option value="natural">自然遺產</option></select></label>
    <label>都道府縣<select class="wh-pref"><option value="">全日本</option>${PREFECTURES.map(p=>`<option value="${p.code}">${esc(p.zh)}</option>`).join('')}</select></label>
    <label>排列<select class="wh-order"><option value="early">按列入年份（由早到近）</option><option value="late">按列入年份（由近到早）</option></select></label></div></div></div>
    <div class="wh-map-frame"><div class="wh-map-scroll-rail wh-map-scroll-rail-left atlas-map-scroll-rail" aria-hidden="true"></div><div class="wh-map-scroll-rail wh-map-scroll-rail-right atlas-map-scroll-rail" aria-hidden="true"></div><div class="wh-basemap-host"></div>${atlasMapRefreshMarkup()}<button type="button" class="atlas-user-location wh-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><div class="wh-map" id="wh-interactive-map" role="region" aria-label="日本世界遺產互動地圖" aria-describedby="wh-map-help"></div>
    <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="wh-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button>
    <p class="wh-marker-readout" role="status" aria-live="polite" aria-atomic="true" hidden><span class="wh-marker-readout-label"></span><a class="wh-google-map" target="_blank" rel="noopener noreferrer">Google 地圖定位 ↗</a></p>
    <div class="wh-detail-dialog" hidden role="dialog" aria-modal="true" aria-label="世界遺產詳細資料"><div class="wh-detail-dialog-panel"><button type="button" class="wh-dialog-close" aria-label="關閉世界遺產詳細資料">關閉</button><section class="wh-dialog-detail" aria-label="世界遺產詳細資料"></section></div></div>
    </div>
    <p class="wh-note" id="wh-map-help"><span class="wh-legend-cultural">● 文化遺產</span> <span class="wh-legend-natural">● 自然遺產</span></p></div>
    <div class="wh-reading"><section class="wh-selection" aria-label="選取遺產詳情" hidden></section>
    <section class="wh-directory" aria-labelledby="wh-list-title"><h2 id="wh-list-title">遺產文字目錄</h2><ul class="wh-list"></ul></section></div></div>
    <p class="wh-note wh-data-note atlas-map-note">資料：UNESCO 世界遺產名錄${data.asOf?` · 更新至 ${esc(data.asOf)}`:''}。列入年份為首次列入名錄的年份；擴展另列。</p>
    <details class="wh-sources atlas-map-sources"><summary>地圖資料出處與授權</summary>
    <p>遺產名稱、列入年份、標準與構成地點資料來自 <a href="https://data.unesco.org/explore/assets/whc001/export/" target="_blank" rel="noopener noreferrer">UNESCO World Heritage Centre 官方資料集</a>（<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>）。地圖標示實際構成地點的代表座標；廣域自然遺產標為範圍代表點，不冒稱入口。地方細節來源列於各地點資料中。</p>
    <p>底圖可選 OpenStreetMap 道路圖或舊站同一套 OpenFreeMap Positron 道路／地名圖；授權及署名見地圖右下角；照片出處另見各遺產圖說。</p>
    </details></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const siteFilterSelect=get<HTMLSelectElement>('.wh-site-filter'),siteCurrent=get<HTMLButtonElement>('.wh-site-current'),siteOptions=get<HTMLElement>('.wh-site-options'),kindSelect=get<HTMLSelectElement>('.wh-kind'),prefSelect=get<HTMLSelectElement>('.wh-pref'),sort=get<HTMLSelectElement>('.wh-order'),filterCurrent=get<HTMLElement>('.wh-filter-current'),filterName=get<HTMLElement>('.wh-filter-name'),filterCount=get<HTMLElement>('.wh-filter-count');
  const updateFilterCurrent=()=>{const site=data.sites.find(item=>item.id===siteFilter);const count=site?site.places.length:data.sites.reduce((total,item)=>total+item.places.length,0);const name=site?site.zh:'全部世界遺產';const number=siteCurrent.querySelector<HTMLElement>('.wh-current-number')!,icon=siteCurrent.querySelector<HTMLElement>('.wh-current-filter-icon')!;number.textContent=site?String(data.sites.indexOf(site)+1):'';number.toggleAttribute('hidden',!site);icon.toggleAttribute('hidden',!!site);filterName.textContent=name;filterCount.textContent=`・${count}處`;filterCurrent.title=`${name}・${count}處`;siteOptions.querySelectorAll<HTMLElement>('[role=option]').forEach(option=>option.setAttribute('aria-selected',option.dataset.site===siteFilter?'true':'false'));};
  siteFilterSelect.value=siteFilter;kindSelect.value=kind;prefSelect.value=pref;sort.value=order;updateFilterCurrent();
  const list=get<HTMLUListElement>('.wh-list'),detail=get<HTMLElement>('.wh-selection');
  const userLocationButton=get<HTMLButtonElement>('.wh-user-location');
  const unbindMapRefresh=bindAtlasMapRefresh(get<HTMLButtonElement>('.atlas-map-refresh'));
  const markerReadout=get<HTMLElement>('.wh-marker-readout'),markerReadoutLabel=get<HTMLElement>('.wh-marker-readout-label'),googleMapLink=get<HTMLAnchorElement>('.wh-google-map');
  const dialog=get<HTMLElement>('.wh-detail-dialog'),dialogDetail=get<HTMLElement>('.wh-dialog-detail'),dialogClose=get<HTMLButtonElement>('.wh-dialog-close');
  const map=L.map(get<HTMLElement>('.wh-map'),{scrollWheelZoom:true,minZoom:3,maxZoom:18,zoomSnap:0.25,zoomDelta:1});
  const basemap=mountSharedBasemapControl(map,get<HTMLElement>('.wh-basemap-host'),{compact:true});
  const markerLayer=L.layerGroup().addTo(map);
  const markers=new Map<string,L.Marker>();
  const listButtonsBySite=new Map<string,HTMLButtonElement[]>();
  const key=(site:HeritageSite,place:HeritagePlace)=>`${site.id}:${site.places.indexOf(place)}`;
  const markerKey=(site:HeritageSite,place:HeritagePlace)=>place.markerId??key(site,place);
  const markerNumbers=new Map<string,string>();
  let labelFrame=0;
  let activePlaceLabels:HTMLElement[]=[];
  let labelSizeCache:LabelSizeCache=new WeakMap();
  let activeMarker:L.Marker|undefined;
  let activeListButtons:HTMLButtonElement[]=[];
  const onReadingChange=()=>{labelSizeCache=new WeakMap();refreshPlaceLabels();};
  window.addEventListener('atlas-reading-change',onReadingChange);
  data.sites.forEach((site,siteIndex)=>site.places.forEach((place,placeIndex)=>{
    markerNumbers.set(key(site,place),`${siteIndex+1}-${placeIndex+1}`);
  }));
  const national=()=>fitJapanOverview(map);
  function updateUrl(){
    const url=new URL(location.href);
    const selectedCounty=selectedPlace&&(selectedPrefCode&&heritagePlaceHasPrefecture(selectedPlace,selectedPrefCode)?selectedPrefCode:selectedPlace.code);
    for(const [name,value] of Object.entries({heritage:siteFilter,site:selected?.id??'',pref:selectedCounty??'',county:pref,place:selected&&selectedPlace&&selected.places.filter(p=>heritagePlaceHasPrefecture(p,selectedCounty??'')).length>1?String(selected.places.indexOf(selectedPlace)):'',kind:kind==='all'?'':kind,order:order==='early'?'':order})) {
      if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
    }
    history.replaceState(history.state,'',url);
  }
  function paintSelection(){
    for(const button of activeListButtons)button.setAttribute('aria-pressed','false');
    const nextButtons:HTMLButtonElement[]=[];
    if(selected){
      const placeIndex=selectedPlace?String(selected.places.indexOf(selectedPlace)):'';
      for(const button of listButtonsBySite.get(selected.id)??[]){
        const active=!button.dataset.place||button.dataset.place===placeIndex;
        if(active){button.setAttribute('aria-pressed','true');nextButtons.push(button);}
      }
    }
    activeListButtons=nextButtons;
    const selectedMarker=selected&&selectedPlace?markers.get(key(selected,selectedPlace)):undefined;
    if(activeMarker&&activeMarker!==selectedMarker){
      activeMarker.getElement()?.classList.remove('is-selected');
      activeMarker.setZIndexOffset(0);
    }
    activeMarker=selectedMarker;
    if(selectedMarker){
      selectedMarker.getElement()?.classList.add('is-selected');
      selectedMarker.setZIndexOffset(1000);
    }
    refreshPlaceLabels();
  }
  function refreshPlaceLabels(){
    if(labelFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(labelFrame);
    const update=()=>{
      labelFrame=0;
      const showAll=map.getZoom()>=8;
      const selectedId=selected&&selectedPlace?key(selected,selectedPlace):null;
      if(!showAll&&!selectedId){
        for(const label of activePlaceLabels)label.classList.remove('is-visible','is-top','is-right','is-left','is-bottom');
        activePlaceLabels=[];
        return;
      }
      const mapRect=get<HTMLElement>('.wh-map').getBoundingClientRect();
      const viewBounds=showAll&&typeof map.getBounds==='function'?map.getBounds().pad(0.15):null;
      const labelById=new Map<string,HTMLElement>();
      const candidates:PlaceLabelCandidate[]=[];
      const entriesToMeasure:Array<{id:string;isSelected:boolean;element:HTMLElement;label:HTMLElement}>=[];
      for(const [id,marker] of markers){
        const isSelected=id===selectedId;
        if(!showAll&&!isSelected)continue;
        if(!isSelected&&viewBounds&&typeof marker.getLatLng==='function'&&!viewBounds.contains(marker.getLatLng()))continue;
        const element=marker.getElement(),placeLabel=element?getCachedMarkerLabel(element,'.wh-place-label'):null;
        if(!element||!placeLabel)continue;
        entriesToMeasure.push({id,isSelected,element,label:placeLabel});
      }
      primeLabelSizes(entriesToMeasure.map(item=>item.label),labelSizeCache);
      for(const {id,isSelected,element,label:placeLabel} of entriesToMeasure){
        labelById.set(id,placeLabel);
        const measured=measureMarkerAndLabel(map,mapRect,element,placeLabel,labelSizeCache,32,32,16,16);
        candidates.push({id,selected:isSelected,pin:measured.pin,label:measured.label});
      }
      const rect=(element:Element|null):LabelRect|null=>{if(!element)return null;const r=element.getBoundingClientRect();return r.width&&r.height?{left:r.left,top:r.top,right:r.right,bottom:r.bottom}:null;};
      const frame=get<HTMLElement>('.wh-map-frame');
      const obstacles=candidates.length?[...Array.from(frame.querySelectorAll<HTMLElement>('.leaflet-control')),get<HTMLButtonElement>('.wh-fullscreen'),get<HTMLElement>('.wh-marker-readout')].filter(element=>!element.hidden).map(rect).filter((item):item is LabelRect=>Boolean(item)):[];
      const placements=visiblePlaceLabels(candidates,{left:mapRect.left,top:mapRect.top,right:mapRect.right,bottom:mapRect.bottom},obstacles);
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
    if(!preserveMapView){const zoom=map.getZoom();map.setView([place.lat,place.lon],Number.isFinite(zoom)?Math.max(zoom,11):11,{animate:false});}
    paintSelection();updateUrl();
    if(focus&&!preserveMapView){
      const heading=detail.querySelector<HTMLElement>('.wh-detail-title')!,doc=root.ownerDocument;
      const reveal=()=>{if(root.contains(heading)){heading.focus({preventScroll:true});(wasFullscreen?detail:heading).scrollIntoView?.({block:'start'});}};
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
    if(inDialog&&title){const placeName=document.createElement('p');placeName.className='wh-dialog-selected-place';placeName.textContent=`目前地點：${returnPlace.label}`;title.after(placeName);}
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
    dialogDetail.scrollTop=0;dialog.hidden=false;document.body.classList.add('wh-detail-open');
    window.requestAnimationFrame?.(()=>{dialogDetail.scrollTop=0;});
    dialogClose.focus({preventScroll:true});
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
  const heritageMarkerCache=new Map<string,L.Marker>();
  const activeLayerMarkers=new Set<L.Marker>();
  function render(fit=true){
    const sites=filterHeritageSites(data,kind,pref,order).filter(site=>!siteFilter||site.id===siteFilter);
    markers.clear();listButtonsBySite.clear();activeListButtons=[];list.replaceChildren();
    const listFragment=document.createDocumentFragment();
    const points:HeritagePlace[]=[];
    const nextLayerMarkers=new Set<L.Marker>();
    for(const site of sites){
      const row=document.createElement('li');row.className='wh-list-item';
      const places=site.places.filter(place=>!pref||heritagePlaceHasPrefecture(place,pref));
      const button=document.createElement('button');button.type='button';button.className='wh-site-select';button.dataset.site=site.id;button.setAttribute('aria-pressed','false');
      button.textContent=`${site.zh} · ${heritageKindLabel(site.kind)} · ${places.length} 個景點 · 列入年份：${site.year}`;
      button.addEventListener('click',()=>choose(site,places.find(place=>place===selectedPlace)??places[0],true));row.append(button);
      const siteButtons=[button];
      const localList=document.createElement('ul');localList.className='wh-local-list';
      const renderedMarkers=new Map<string,L.Marker>();
      for(const place of places){
        points.push(place);
        const local=document.createElement('li'),pick=document.createElement('button');pick.type='button';pick.dataset.site=site.id;pick.dataset.place=String(site.places.indexOf(place));pick.className='wh-place-select';pick.setAttribute('aria-pressed','false');
        const placePrefectures=heritagePlacePrefectureCodes(place).map(code=>PREFECTURES.find(p=>p.code===code)?.zh).filter(Boolean).join('／');
        const placeKey=key(site,place);
        const number=markerNumbers.get(placeKey)??'??';
        pick.textContent=`#${number} · ${placePrefectures} · ${place.label}${place.markerId?' · 共用 marker':''}`;
        pick.addEventListener('click',()=>choose(site,place,true));siteButtons.push(pick);local.append(pick);localList.append(local);
        const group=markerKey(site,place);let marker=renderedMarkers.get(group);
        if(!marker){
          const cacheKey=`${group}\0${placeKey}`;
          marker=heritageMarkerCache.get(cacheKey);
          if(!marker){
            marker=L.marker([place.lat,place.lon],{keyboard:true,title:`#${number} · ${site.zh} · ${placePrefectures} · ${place.label}`,alt:`#${number} · ${site.zh} · ${placePrefectures} · ${place.label}`,
              icon:L.divIcon({className:`wh-marker wh-${site.kind}${number.length===4?' wh-marker-compact-number':''}${number.length>4?' wh-marker-long-number':''}`,html:`<span aria-hidden="true">${number}</span><span class="wh-place-label" aria-hidden="true">${esc(place.label)}</span>`,iconSize:[32,32],iconAnchor:[16,16]})});
            // Reserve the top edge for the map's fullscreen control and its touch target.
            marker.bindPopup(heritagePopup(site,place,number),{maxWidth:340,minWidth:230,autoPan:true,keepInView:true,autoPanPaddingTopLeft:[5,80],autoPanPaddingBottomRight:[56,8]});
            marker.on('click',()=>chooseMarker(site,place,marker!));
            marker.on('keydown',event=>{
              const original=(event as L.LeafletKeyboardEvent).originalEvent;
              if(original.key==='Enter'||original.key===' '){
                L.DomEvent.stop(original);chooseMarker(site,place,marker!);
              }
            });
            heritageMarkerCache.set(cacheKey,marker);
          }
          renderedMarkers.set(group,marker);
          nextLayerMarkers.add(marker);
        }
        markers.set(placeKey,marker);
      }
      listButtonsBySite.set(site.id,siteButtons);
      row.append(localList);listFragment.append(row);
    }
    if(typeof markerLayer.removeLayer==='function'){
      for(const previous of activeLayerMarkers){
        if(!nextLayerMarkers.has(previous)){
          markerLayer.removeLayer(previous);
          activeLayerMarkers.delete(previous);
        }
      }
      for(const next of nextLayerMarkers){
        if(!activeLayerMarkers.has(next)){
          markerLayer.addLayer(next);
          activeLayerMarkers.add(next);
        }
      }
    }else{
      markerLayer.clearLayers();
      activeLayerMarkers.clear();
      for(const next of nextLayerMarkers){
        markerLayer.addLayer(next);
        activeLayerMarkers.add(next);
      }
    }
    list.append(listFragment);
    if(!sites.length){const empty=document.createElement('li');empty.className='wh-empty';empty.textContent=data.sites.length?'此篩選沒有已列入名錄的世界遺產。':'世界遺產資料準備中。';list.append(empty);}
    if(fit){if(points.length)map.fitBounds(L.latLngBounds(points.map(p=>L.latLng(p.lat,p.lon))),{padding:[25,25],maxZoom:10,animate:false});else national();}
    paintSelection();updateUrl();
  }
  const closeSiteOptions=()=>{siteOptions.hidden=true;siteCurrent.setAttribute('aria-expanded','false');};
  siteCurrent.addEventListener('click',()=>{siteOptions.hidden=!siteOptions.hidden;siteCurrent.setAttribute('aria-expanded',String(!siteOptions.hidden));});
  siteOptions.addEventListener('click',event=>{const option=(event.target as Element).closest<HTMLElement>('[role=option]');if(!option)return;siteFilterSelect.value=option.dataset.site??'';closeSiteOptions();siteFilterSelect.dispatchEvent(new Event('change'));siteCurrent.focus({preventScroll:true});});
  const dismissSiteOptions=(event:MouseEvent)=>{if(!get<HTMLElement>('.wh-filter-panel').contains(event.target as Node))closeSiteOptions();};
  const siteOptionsKeydown=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!siteOptions.hidden){closeSiteOptions();siteCurrent.focus({preventScroll:true});}};
  document.addEventListener('click',dismissSiteOptions);
  document.addEventListener('keydown',siteOptionsKeydown);
  siteFilterSelect.addEventListener('change',()=>{siteFilter=siteFilterSelect.value;updateFilterCurrent();selected=siteFilter?data.sites.find(site=>site.id===siteFilter):selected;selectedPlace=selected?.places[0];render();});
  kindSelect.addEventListener('change',()=>{kind=kindSelect.value;render();});
  prefSelect.addEventListener('change',()=>{pref=prefSelect.value;render();});
  // Sort changes only list order. Keep the current county, details, view and focused control.
  sort.addEventListener('change',()=>{order=sort.value;render(false);});
  const recenterSelectedPlace=()=>{if(!selected||!selectedPlace)return;map.closePopup();map.setView([selectedPlace.lat,selectedPlace.lon],map.getZoom(),{animate:false});};
  const mapElement=get<HTMLElement>('.wh-map');
  const onPopupCloseButton=(event:MouseEvent)=>{const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;event.preventDefault();event.stopPropagation();map.closePopup();window.requestAnimationFrame(recenterSelectedPlace);};
  mapElement.addEventListener('click',onPopupCloseButton,true);
  map.on('click',recenterSelectedPlace);
  map.on('zoomend moveend',refreshPlaceLabels);
  render(pref!==''||kind!=='all'||siteFilter!=='');if(!pref&&kind==='all'&&!siteFilter)national();if(selected&&selectedPlace){choose(selected,selectedPlace,false);openDialog(selected,selectedPlace,false);}
  const frame=get<HTMLElement>('.wh-map-frame');
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const unbindUserLocation=bindLeafletUserLocationWithHook(userLocationButton,map,position=>{
    if(!isJapanCoordinate(position))basemap.setMode('streets');
  });
  const stopFullscreen=bindAtlasFullscreen(frame,get<HTMLButtonElement>('.wh-fullscreen'),()=>map.invalidateSize({pan:true}),()=>map.closePopup());
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;
  resize?.observe(get('.wh-map'));
  lifecycle.add(()=>{window.removeEventListener('atlas-reading-change',onReadingChange);document.removeEventListener('click',dismissSiteOptions);document.removeEventListener('keydown',siteOptionsKeydown);if(labelFrame&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(labelFrame);document.body.classList.remove('wh-detail-open');document.removeEventListener('keydown',dialogKeydown);window.removeEventListener('popstate',onHeritageHistory);root.removeEventListener('click',openPopupDetail,true);mapElement.removeEventListener('click',onPopupCloseButton,true);unbindMapOverlayDismissal();unbindMapRefresh();unbindUserLocation();stopFullscreen();resize?.disconnect();basemap.destroy();map.remove();});
  mounted.set(root,()=>lifecycle.dispose());
}
