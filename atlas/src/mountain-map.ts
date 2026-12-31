import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {JAPAN_100_MOUNTAINS, type JapaneseMountain, type JapaneseMountainVideo} from './mountain-data';
import {bindMountainPicker,type MountainPicker} from './mountain-map-picker';
import {mountainNumber,visibleMountainLabels,type MountainLabelCandidate} from './mountain-map-labels';
import {escapeHtml as esc, icon, normalize} from './ui';
import {createStaticYoutubeThumbnail} from './youtube-thumbnail';
import MOUNTAIN_LOCATIONS from 'virtual:place-locations/mountain';
import {appendPlaceLocation, getPlaceLocationFromData, googleMapsStreetViewUrl} from './place-locations-ui';
import {mountSharedBasemapControl} from './shared-basemap-control';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {fitJapanOverview} from './japan-map-standards';
import {bindLeafletUserLocationWithHook,isJapanCoordinate} from './user-location';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh} from './atlas-map-refresh';
import mountainPhotos from './mountain-photos.json';
import {createMountainEnrichmentLoader,MOUNTAIN_ENRICHMENT_IDS} from './mountain-enrichment-loader';
import {getCachedMarkerLabel,measureMarkerAndLabel,primeLabelSizes,type LabelSizeCache} from './map-label-measure';
import './mountain-map.css';
import './place-location.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
const GUIDE_INDEX='https://tozangoods.com/hyakumeizan-guide/';
const YAMAP_LIST='https://yamap.com/magazine/13715';
const GSI_PAGE='https://www.gsi.go.jp/kihonjohochousa/kihonjohochousa41139.html';
const GSI_TERMS='https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html';
const GUIDE_SEARCH=(name:string)=>`https://tozangoods.com/?s=${encodeURIComponent(name.replace(/[（(].*?[）)]/g,''))}`;
const VIDEO_ID=/^[\w-]{11}$/;
type MountainPhoto={src:string;alt:string;caption:string;author:string;sourceUrl:string;license:string;licenseUrl?:string;modification?:string;originalTitle?:string};
const loadMountainEnrichment=createMountainEnrichmentLoader(MOUNTAIN_ENRICHMENT_IDS,import.meta.env.BASE_URL);
function loadMountainDetailData(mountainId:string){
  return Promise.all([loadMountainEnrichment(mountainId),import('./mountain-enrichment-view')])
    .then(([enrichment,render])=>({enrichment,render}));
}

export function bindMountainPlayer(button:HTMLButtonElement,slot:HTMLElement,videoId:string,title:string):void{
  if(!VIDEO_ID.test(videoId))return;
  button.addEventListener('click',()=>{
    if(slot.querySelector('iframe'))return;
    const iframe=document.createElement('iframe');iframe.title=`${title} 登山影片`;
    iframe.src=`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`;
    iframe.loading='lazy';iframe.referrerPolicy='strict-origin-when-cross-origin';
    iframe.allow='accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;
    slot.append(iframe);button.disabled=true;button.textContent='影片已載入';
  });
}

export function mountJapaneseMountains(root:HTMLElement,params:URLSearchParams,data:readonly JapaneseMountain[]=JAPAN_100_MOUNTAINS):void{
  mounted.get(root)?.();
  const areas=[...new Set(data.map(m=>m.region))];
  let area=areas.includes(params.get('area')||'')?params.get('area')!:'全部區域';
  let query=params.get('q')||'';
  let order=params.get('sort')==='high'?'high':'name';
  let selected=data.find(m=>m.id===params.get('mount'));
  root.innerHTML=`<section class="mt-page" aria-labelledby="mt-title">
    <div class="mt-heading"><div><p class="mt-eyebrow">JAPAN · 100 SUMMITS</p><h1 id="mt-title">日本百名山互動地圖</h1><p>以互動地圖查看日本百名山的位置、標高與登山資料。</p></div><span class="mt-count"><strong>100</strong><span>座名山</span></span></div>
    <details class="mt-settings"><summary>${icon('filter',18)}<span>搜尋、篩選與排序</span></summary><form class="mt-controls"><label class="mt-search-label">搜尋山名或地區<input class="mt-search" type="search" placeholder="例如：富士山、北海道" autocomplete="off" aria-label="搜尋百名山"></label>
      <label>區域<select class="mt-area"><option value="全部區域">全部區域</option>${areas.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('')}</select></label>
      <label>排序<select class="mt-sort"><option value="name">編號順序（001–100）</option><option value="high">標高由高至低</option></select></label>
      <button type="submit" class="mt-search-submit">搜尋</button><button type="button" class="mt-reset">重設日本全圖</button></form></details>
    <p class="mt-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <div class="mt-workspace"><div class="mt-map-column"><div class="mt-map-frame"><div class="atlas-map-scroll-rail atlas-map-scroll-rail-left" aria-hidden="true"></div><div class="atlas-map-scroll-rail atlas-map-scroll-rail-right" aria-hidden="true"></div><div class="mt-basemap-host"></div>${atlasMapRefreshMarkup()}<svg class="mt-shared-defs" aria-hidden="true" width="0" height="0" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"><defs><linearGradient id="mt-pin-gradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#893626"/><stop offset="100%" stop-color="#c66f5c"/></linearGradient><linearGradient id="mt-pin-active-gradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#1c3d31"/><stop offset="100%" stop-color="#4f7163"/></linearGradient></defs></svg><button type="button" class="atlas-user-location mt-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><button type="button" class="mt-fullscreen" aria-label="展開地圖" title="展開地圖" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/></svg></button><div class="mt-picker-slot"><div class="mt-picker"></div></div><div class="mt-map" role="region" aria-label="日本百名山地形互動地圖" aria-describedby="mt-map-help" tabindex="0"></div></div>
      <p class="mt-note atlas-map-note" id="mt-map-help">地圖標示各山位置；放大可查看個別山名。</p></div>
    <div class="mt-side"><section class="mt-detail" aria-label="所選山峰資訊"><p class="mt-placeholder">從地圖或下方目錄選一座山，查看標高、所在地、登山指南及影片。</p></section>
      <section class="mt-directory" aria-labelledby="mt-list-title"><div class="mt-list-heading"><h2 id="mt-list-title">山峰目錄</h2><span class="mt-list-count"></span></div><ul class="mt-list"></ul></section></div></div>
    <div class="mt-detail-dialog" hidden role="dialog" aria-modal="true" aria-label="山峰詳細資料"><div class="mt-detail-dialog-panel"><button type="button" class="mt-dialog-close" aria-label="關閉山峰詳細資料">關閉</button><section class="mt-dialog-detail mt-detail" aria-label="山峰詳細資料"></section></div></div>
    <section class="mt-climbers" aria-labelledby="mt-climbers-title"><div class="mt-section-heading"><div><p class="mt-eyebrow">HIKING STORIES</p><h2 id="mt-climbers-title">女性登山者的百名山作品</h2></div><p>收錄登山者的訪談、影片與頻道作品。</p></div>
      <div class="mt-climber-grid">
        <article class="mt-climber"><h3>安涼奈（アリョーナ）</h3><p>以日本百名山與山岳旅行為題材分享登山作品。</p><p><a href="https://www.yamakei-online.com/yk/issue/columbia_enjoymountain3-3/" target="_blank" rel="noopener noreferrer">閱讀訪談</a><a href="https://www.youtube.com/@aryon_yama" target="_blank" rel="noopener noreferrer">YouTube 頻道</a></p></article>
        <article class="mt-climber"><h3>あどちゃんねる</h3><p>分享日本百名山行程與山岳旅行影片。</p><p><a class="mt-story-video" data-preview-id="wlvH7Y_-ETU" href="https://www.youtube.com/watch?v=wlvH7Y_-ETU" target="_blank" rel="noopener noreferrer">富士山登山影片</a><a class="mt-story-video" data-preview-id="QiIlCIpYHcw" href="https://www.youtube.com/playlist?list=PLZ96RvWv81zvc5DROKMkHHcVCQmmAjYa5" target="_blank" rel="noopener noreferrer">百名山播放清單（首片封面）</a><a class="mt-story-video" data-preview-id="WhUFqOpC1mE" href="https://www.youtube.com/watch?v=WhUFqOpC1mE" target="_blank" rel="noopener noreferrer">日本縱走影片</a><a href="https://www.instagram.com/ad.nyan/" target="_blank" rel="noopener noreferrer">Instagram 自介</a></p></article>
        <article class="mt-climber"><h3>ちょまるの登山ちゃんねる</h3><p>分享甲武信岳登山紀錄與山岳旅行影片。</p><p><a class="mt-story-video" data-preview-id="FR5Bdz647NA" href="https://www.youtube.com/watch?v=FR5Bdz647NA" target="_blank" rel="noopener noreferrer">甲武信岳登山影片</a><a href="https://www.youtube.com/@chomayama" target="_blank" rel="noopener noreferrer">YouTube 頻道</a></p></article>
      </div></section>
    <details class="mt-sources atlas-map-sources"><summary>名單、地圖與登山資料來源</summary>
      <p>百名山名單來源：<a href="${YAMAP_LIST}" target="_blank" rel="noopener noreferrer">YAMAP「日本百名山一覧」</a>。</p>
      <p>山頂標高、座標與都道府縣以 <a href="${GSI_PAGE}" target="_blank" rel="noopener noreferrer">日本國土地理院 2026年3月31日版山岳資料</a>核對（<a href="${GSI_TERMS}" target="_blank" rel="noopener noreferrer">資料使用條款</a>）。</p>
      <p>逐山按鈕連到<a href="${GUIDE_INDEX}" target="_blank" rel="noopener noreferrer">百名山登山指南索引</a>及該山搜尋結果，查看登山口、不同路線、交通、山屋與適用時的纜車資訊。路線管制、天候、山屋營業和交通時刻會隨季節改變，出發前請再查當地營運單位或主管機關公告。</p>
      <p>山峰資料卡提供登山影片與搜尋連結；影片封面點擊後才載入 YouTube。</p>
      <p>預設保留<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">國土地理院地理院圖磚</a>地形底圖；亦可在地圖工具列切換 OpenStreetMap 道路圖或舊站同一套 OpenFreeMap Positron 道路／地名圖。色別標高圖和<a href="https://www.gsi.go.jp/bousaichiri/hillshademap.html" target="_blank" rel="noopener noreferrer">陰影起伏圖</a>由最低地圖倍率開始保持顯示，並在較近比例尺以淡色地圖線條輔助呈現等高線和地名。圖層經透明度疊加顯示，並非地理院原始成圖；色別標高圖的海域部使用海上保安廳海洋情報部資料。利用規則見<a href="${GSI_TERMS}" target="_blank" rel="noopener noreferrer">國土地理院內容利用規約</a>。</p>
      <p>登山者作品來源：<a href="https://www.yamakei-online.com/yk/issue/columbia_enjoymountain3-3/" target="_blank" rel="noopener noreferrer">安涼奈訪談</a>、<a href="https://www.instagram.com/ad.nyan/" target="_blank" rel="noopener noreferrer">あどちゃんねる Instagram</a>、<a href="https://www.youtube.com/watch?v=WhUFqOpC1mE" target="_blank" rel="noopener noreferrer">日本縱走影片</a>、<a href="https://www.youtube.com/watch?v=FR5Bdz647NA" target="_blank" rel="noopener noreferrer">ちょまる甲武信岳登山影片</a>。</p>
    </details>
  </section>`;
  root.querySelectorAll<HTMLAnchorElement>('.mt-story-video').forEach(link=>{
    const title=link.textContent?.trim()||'YouTube 影片';
    const poster=createStaticYoutubeThumbnail(link.dataset.previewId||'',title,'detail',true);
    if(!poster)return;
    const label=document.createElement('span');label.className='mt-story-video-label';label.textContent=title;
    link.replaceChildren(poster,label);
  });
  const get=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!;
  const search=get<HTMLInputElement>('.mt-search'),areaSelect=get<HTMLSelectElement>('.mt-area'),sort=get<HTMLSelectElement>('.mt-sort');
  const settings=get<HTMLDetailsElement>('.mt-settings'),settingsToggle=get<HTMLElement>('.mt-settings>summary'),settingsForm=get<HTMLFormElement>('.mt-controls');
  const status=get<HTMLElement>('.mt-status'),detail=get<HTMLElement>('.mt-detail'),dialog=get<HTMLElement>('.mt-detail-dialog'),dialogDetail=get<HTMLElement>('.mt-dialog-detail'),dialogClose=get<HTMLButtonElement>('.mt-dialog-close'),list=get<HTMLUListElement>('.mt-list'),listCount=get<HTMLElement>('.mt-list-count');
  const mapFrame=get<HTMLElement>('.mt-map-frame'),userLocationButton=get<HTMLButtonElement>('.mt-user-location'),fullscreenButton=get<HTMLButtonElement>('.mt-fullscreen');
  let unbindMapRefresh=()=>{};
  let resetInProgress=false;
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(root);
  const onPopupDetailClick=(event:MouseEvent)=>{
    const target=event.target;
    if(!(target instanceof Element))return;
    const button=target.closest<HTMLButtonElement>('.mt-popup-detail');
    if(!button)return;
    const mountain=data.find(item=>item.id===button.dataset.mountainId);
    if(mountain){
      // The popup is opened while the map is expanded. Leave that mode first;
      // otherwise the expanded map remains above the detail dialog on mobile.
      if(mapFrame.classList.contains('mt-map-expanded'))setFallbackFullscreen(false);
      if(document.fullscreenElement===mapFrame&&document.exitFullscreen){
        void document.exitFullscreen().catch(()=>undefined);
      }
      openDetailDialog(mountain,button);
    }
  };
  // Leaflet renders popup panes outside mapFrame, so capture detail actions
  // at document level before the popup handler opens the external dialog.
  document.addEventListener('click',onPopupDetailClick,true);
  let picker:MountainPicker|undefined;
  search.value=query;areaSelect.value=area;sort.value=order;
  const closeSettings=()=>{settings.open=false;settingsToggle.focus({preventScroll:true});};
  // OpenFreeMap is a MapLibre canvas mounted inside a Leaflet pane. Leaflet's
  // zoom animation transforms the whole map pane while MapLibre also updates
  // its own camera; disabling the animation keeps one transform source so the
  // canvas and the Leaflet markers remain locked together after every zoom.
  const map=L.map(get<HTMLElement>('.mt-map'),{scrollWheelZoom:true,minZoom:3,maxZoom:17,zoomControl:true,zoomSnap:0.25,zoomDelta:0.25,zoomAnimation:false,markerZoomAnimation:false});
  map.attributionControl.setPrefix(false);
  const gsiAttribution='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">出典：國土地理院・地理院圖磚</a>';
  map.createPane('mt-base-pane');map.getPane('mt-base-pane')!.style.zIndex='190';
  map.createPane('mt-relief-pane');map.getPane('mt-relief-pane')!.style.zIndex='200';
  map.createPane('mt-shade-pane');map.getPane('mt-shade-pane')!.style.zIndex='205';
  map.createPane('mt-contour-pane');map.getPane('mt-contour-pane')!.style.zIndex='210';
  const originalLayers=[
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',{pane:'mt-base-pane',minZoom:3,minNativeZoom:4,maxZoom:5,maxNativeZoom:4,updateWhenZooming:false,keepBuffer:1,attribution:gsiAttribution}),
    // GSI relief/shade tiles are not complete at the low overview zooms used
    // on phones. Showing them below their native coverage leaves rectangular
    // ocean patches while neighbouring tiles are still on the standard map.
    // Keep the complete standard layer for the overview; enable terrain at z5.
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/relief/{z}/{x}/{y}.png',{pane:'mt-relief-pane',minZoom:5,minNativeZoom:5,maxZoom:17,maxNativeZoom:15,updateWhenZooming:false,keepBuffer:1,attribution:gsiAttribution}),
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/hillshademap/{z}/{x}/{y}.png',{pane:'mt-shade-pane',minZoom:5,minNativeZoom:4,maxZoom:17,maxNativeZoom:16,opacity:0.38,updateWhenZooming:false,keepBuffer:1,attribution:gsiAttribution}),
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{pane:'mt-contour-pane',minZoom:9,maxZoom:17,maxNativeZoom:18,opacity:0.24,updateWhenZooming:false,keepBuffer:1,attribution:gsiAttribution}),
  ];
  const basemap=mountSharedBasemapControl(map,get<HTMLElement>('.mt-basemap-host'),{originalLayers,originalLabel:'國土地理院地形圖',compact:true});
  const bindUserLocation=()=>bindLeafletUserLocationWithHook(userLocationButton,map,position=>{
    if(!isJapanCoordinate(position))basemap.setMode('streets');
  });
  let unbindUserLocation=bindUserLocation();
  const resetUserLocation=()=>{
    unbindUserLocation();
    userLocationButton.disabled=false;delete userLocationButton.dataset.locationState;
    userLocationButton.title='定位我目前位置';userLocationButton.setAttribute('aria-label','定位我目前位置');
    unbindUserLocation=bindUserLocation();
  };
  // Keep every summit as its own marker at every zoom; IDs do not change with scale.
  const markerLayer=L.layerGroup().addTo(map);
  const markers=new Map<string,L.Marker>();
  const listButtons=new Map<string,HTMLButtonElement>();
  const fitJapan=()=>fitJapanOverview(map);
  let labelFrame=0;
  let activeLabels:HTMLElement[]=[];
  let labelSizeCache:LabelSizeCache=new WeakMap();
  let activeMarker:L.Marker|undefined;
  let activeListButton:HTMLButtonElement|undefined;
  const onReadingChange=()=>{labelSizeCache=new WeakMap();refreshMountainLabels();};
  window.addEventListener('atlas-reading-change',onReadingChange);
  const refreshMountainLabels=()=>{
    if(labelFrame)cancelAnimationFrame(labelFrame);
    // Re-measure after Leaflet finishes updating marker positions.
    labelFrame=requestAnimationFrame(()=>{
      labelFrame=0;
      const container=map.getContainer();
      if(!container?.isConnected)return;
      const showAll=map.getZoom()>=8;
      const selectedId=selected?.id;
      if(!showAll&&!selectedId){
        for(const label of activeLabels)label.classList.remove('is-visible','is-top','is-right','is-left');
        activeLabels=[];
        return;
      }
      const bounds=container.getBoundingClientRect();
      const viewBounds=showAll&&typeof map.getBounds==='function'?map.getBounds().pad(0.15):null;
      const candidates:MountainLabelCandidate[]=[];
      const labels=new Map<string,HTMLElement>();
      const entriesToMeasure:Array<{id:string;isSelected:boolean;element:HTMLElement;label:HTMLElement}>=[];
      for(const [id,marker] of markers){
        const isSelected=id===selectedId;
        if(!showAll&&!isSelected)continue;
        if(!isSelected&&viewBounds&&typeof marker.getLatLng==='function'&&!viewBounds.contains(marker.getLatLng()))continue;
        const element=marker.getElement(),label=element?getCachedMarkerLabel(element,'.mt-mountain-label'):null;
        if(!element||!label)continue;
        entriesToMeasure.push({id,isSelected,element,label});
      }
      primeLabelSizes(entriesToMeasure.map(item=>item.label),labelSizeCache);
      for(const {id,isSelected,element,label} of entriesToMeasure){
        labels.set(id,label);
        const measured=measureMarkerAndLabel(map,bounds,element,label,labelSizeCache,32,40,16,39);
        candidates.push({id,label:measured.label,pin:measured.pin,selected:isSelected});
      }
      const obstacles=candidates.length?Array.from(mapFrame.querySelectorAll<HTMLElement>('.mt-picker-slot,.mt-fullscreen,.leaflet-control-zoom,.leaflet-control-attribution'))
        .map(element=>element.getBoundingClientRect()):[];
      const placements=visibleMountainLabels(candidates,bounds,obstacles);
      for(const label of activeLabels)label.classList.remove('is-visible','is-top','is-right','is-left');
      const nextActive:HTMLElement[]=[];
      for(const [id,side] of placements){
        const label=labels.get(id);if(!label)continue;
        label.classList.add('is-visible');
        if(side!=='bottom')label.classList.add(`is-${side}`);
        nextActive.push(label);
      }
      activeLabels=nextActive;
    });
  };
  const expandPath='M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5',collapsePath='M3 8h5V3M16 3v5h5M21 16h-5v5M8 21v-5H3';
  const syncFullscreen=()=>{
    const expanded=document.fullscreenElement===mapFrame||mapFrame.classList.contains('mt-map-expanded');
    fullscreenButton.setAttribute('aria-pressed',String(expanded));
    fullscreenButton.setAttribute('aria-label',expanded?'收起地圖':'展開地圖');
    fullscreenButton.title=expanded?'收起地圖':'展開地圖';
    fullscreenButton.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${expanded?collapsePath:expandPath}"/></svg>`;
    window.requestAnimationFrame(()=>map.invalidateSize({pan:false}));
  };
  const setFallbackFullscreen=(expanded:boolean)=>{
    mapFrame.classList.toggle('mt-map-expanded',expanded);document.body.classList.toggle('mt-mountain-fullscreen',expanded);syncFullscreen();
  };
  async function resetMountainMap():Promise<void>{
    if(resetInProgress)return;
    resetInProgress=true;
    let fullscreenExitFailed=false;
    try{
      map.closePopup();
      if(!dialog.hidden){clearDialogHistory();closeDetailDialog(false);}
      selected=undefined;query='';search.value='';area='全部區域';areaSelect.value=area;order='name';sort.value=order;
      picker?.reset();
      detailGenerations.set(detail,(detailGenerations.get(detail)||0)+1);detail.removeAttribute('data-mountain-id');detail.innerHTML='<p class="mt-placeholder">從地圖或下方目錄選一座山，查看標高、所在地、登山指南及影片。</p>';
      detailGenerations.set(dialogDetail,(detailGenerations.get(dialogDetail)||0)+1);dialogDetail.removeAttribute('data-mountain-id');dialogDetail.replaceChildren();
      resetUserLocation();
      basemap.setMode('original');
      render();fitJapan();closeSettings();
      setFallbackFullscreen(false);
      if(document.fullscreenElement===mapFrame&&document.exitFullscreen){
        try{await document.exitFullscreen();}catch{fullscreenExitFailed=true;}
      }
      syncFullscreen();
      if(fullscreenExitFailed)status.textContent='地圖已重設，但瀏覽器拒絕退出全螢幕；請按右上角按鈕退出。';
    }finally{resetInProgress=false;}
  }
  const onFullscreenChange=()=>syncFullscreen();
  const onFullscreenKey=(event:KeyboardEvent)=>{if(event.key==='Escape'&&mapFrame.classList.contains('mt-map-expanded'))setFallbackFullscreen(false);};
  fullscreenButton.addEventListener('click',async()=>{
    picker?.close();
    if(document.fullscreenElement===mapFrame){await document.exitFullscreen();return;}
    if(mapFrame.classList.contains('mt-map-expanded')){setFallbackFullscreen(false);return;}
    if(mapFrame.requestFullscreen){try{await mapFrame.requestFullscreen();return;}catch{/* Use the CSS fallback when fullscreen is unavailable or denied. */}}
    setFallbackFullscreen(true);
  });
  document.addEventListener('fullscreenchange',onFullscreenChange);document.addEventListener('keydown',onFullscreenKey);
  const recenterSelectedMountain=()=>{if(!selected)return;map.closePopup();map.setView([selected.latitude,selected.longitude],map.getZoom(),{animate:false});};
  const onPopupCloseButton=(event:MouseEvent)=>{const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;event.preventDefault();event.stopPropagation();map.closePopup();window.requestAnimationFrame(recenterSelectedMountain);};
  mapFrame.addEventListener('click',onPopupCloseButton,true);
  map.on('click',recenterSelectedMountain);
  map.on('zoomend',refreshMountainLabels);
  map.on('moveend',refreshMountainLabels);

  function updateUrl(){
    const url=new URL(location.href);
    for(const [key,value] of Object.entries({mount:selected?.id||'',area:area==='全部區域'?'':area,q:query,sort:order==='name'?'':order})){
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    history.replaceState(history.state,'',url);
  }
  function paintSelection(){
    const nextMarker=selected?markers.get(selected.id):undefined;
    if(activeMarker&&activeMarker!==nextMarker){
      activeMarker.getElement()?.classList.remove('mt-active');
      activeMarker.setZIndexOffset(0);
    }
    activeMarker=nextMarker;
    if(nextMarker){
      nextMarker.getElement()?.classList.add('mt-active');
      nextMarker.setZIndexOffset(1000);
    }
    const nextButton=selected?listButtons.get(selected.id):undefined;
    if(activeListButton&&activeListButton!==nextButton)activeListButton.setAttribute('aria-pressed','false');
    activeListButton=nextButton;
    if(nextButton)nextButton.setAttribute('aria-pressed','true');
  }
  const detailGenerations=new WeakMap<HTMLElement,number>();
  function renderDetail(mountain:JapaneseMountain,target:HTMLElement=detail){
    const generation=(detailGenerations.get(target)||0)+1;detailGenerations.set(target,generation);
    const mapUrl=`https://www.google.com/maps/search/?api=1&query=${mountain.latitude},${mountain.longitude}`;
    const photo=(mountainPhotos as Record<string,MountainPhoto>)[mountain.id];
    const photoMarkup=photo?`<figure class="mt-mountain-photo"><img class="photo" src="${esc(import.meta.env.BASE_URL+photo.src.replace(/^\//,''))}" alt="${esc(photo.alt)}" loading="lazy" decoding="async"><figcaption><span class="mt-photo-caption">${esc(photo.caption)}</span><span class="mt-photo-credit">作者：${esc(photo.author)}；來源：<a href="${esc(photo.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.originalTitle||'照片來源')}</a>；授權：${photo.licenseUrl?`<a href="${esc(photo.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(photo.license)}</a>`:esc(photo.license)}${photo.license.startsWith('CC BY-SA')?`；本站轉檔版本依此授權條款分享。`:''}</span>${photo.modification!==undefined?`<span class="mt-photo-modification">修改：${esc(photo.modification)}</span>`:''}</figcaption></figure>`:'';
    const verifiedAccess=getPlaceLocationFromData(`mountain:${mountain.id}`,mountain.name,MOUNTAIN_LOCATIONS);
    const videos:JapaneseMountainVideo[]=[...(mountain.videoId?[{videoId:mountain.videoId,videoTitle:mountain.videoTitle||mountain.name}]:[]),...(mountain.additionalVideos||[])].filter(video=>VIDEO_ID.test(video.videoId));
    const videoMarkup=videos.length?videos.map((video,index)=>{
      const title=video.videoTitle||mountain.name;
      const channel=video.channelName&&video.channelUrl?`<p class="mt-video-channel">頻道：<a href="${esc(video.channelUrl)}" target="_blank" rel="noopener noreferrer">${esc(video.channelName)}（YouTube）</a></p>`:'';
      return `<div class="mt-video-entry"><p class="mt-video-title">${esc(title)}</p>${channel}<div class="mt-video-actions"><button type="button" class="mt-play-video" data-video-index="${index}">載入影片</button><a href="https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟</a></div><div class="mt-player-slot" aria-live="polite"></div></div>`;
    }).join(''):`<p class="mt-no-video">目前沒有核實到標題明確對應這座山的影片。</p><a class="mt-playlist-link" href="https://www.youtube.com/results?search_query=${encodeURIComponent(mountain.name+' 登山')}" target="_blank" rel="noopener noreferrer">搜尋此山的登山影片</a><a class="mt-playlist-link" href="https://www.youtube.com/playlist?list=PLZ96RvWv81zvc5DROKMkHHcVCQmmAjYa5" target="_blank" rel="noopener noreferrer">瀏覽あどちゃんねる百名山播放清單</a>`;
    target.dataset.mountainId=mountain.id;
    target.innerHTML=`<p class="mt-detail-kicker">${esc(mountain.region)} · ${esc(mountain.prefecture)} · #${mountainNumber(mountain.id)}</p><h2 class="mt-detail-title" tabindex="-1">${esc(mountain.name)}</h2><p class="mt-elevation">${mountain.heightMeters.toLocaleString('zh-Hant')}<span> 公尺</span></p>
      <p class="mt-coordinate">山頂座標（山頂位置，非登山口）：${mountain.latitude.toFixed(5)}°N, ${mountain.longitude.toFixed(5)}°E</p>
      <div class="mt-actions"><button type="button" class="mt-locate-mountain">在本頁地圖定位</button><a href="${mapUrl}" target="_blank" rel="noopener noreferrer">山頂 Google 地圖</a><a href="${GUIDE_SEARCH(mountain.name)}" target="_blank" rel="noopener noreferrer">查路線、交通、山屋及纜車</a></div>
      ${photoMarkup}<section class="mt-detail-extra" role="status" aria-live="polite">正在載入山岳資料與實景相片…</section><section class="mt-video"><h3>對應登山影片</h3>${videoMarkup}</section>`;
    appendPlaceLocation(target, verifiedAccess);
    target.querySelector<HTMLButtonElement>('.mt-locate-mountain')?.addEventListener('click',()=>locateMountain(mountain,target===dialogDetail));
    const locationRow=target.querySelector<HTMLElement>('.place-location');
    if(locationRow)target.querySelector('.mt-coordinate')?.after(locationRow);
    target.querySelectorAll<HTMLButtonElement>('.mt-play-video').forEach((play,index)=>{
      const video=videos[index];
      const slot=play.closest<HTMLElement>('.mt-video-entry')?.querySelector<HTMLElement>('.mt-player-slot');
      if(!video||!slot)return;
      const title=video.videoTitle||mountain.name;
      const poster=createStaticYoutubeThumbnail(video.videoId,title);
      if(poster){const label=document.createElement('span');label.className='mt-play-video-label';label.textContent='點擊封面載入播放';play.replaceChildren(poster,label);play.setAttribute('aria-label',`點擊封面載入並播放${title}`);}
      bindMountainPlayer(play,slot,video.videoId,title);
    });
    const loadResearch=()=>{
      if(target.dataset.mountainId!==mountain.id)return;
      const extra=target.querySelector<HTMLElement>('.mt-detail-extra');
      if(!extra)return;
      extra.textContent='正在載入山岳資料與實景相片…';
      void loadMountainDetailData(mountain.id).then(({enrichment,render})=>{
        if(target.dataset.mountainId!==mountain.id||detailGenerations.get(target)!==generation)return;
        const research=enrichment as {photos?:Parameters<typeof render.renderMountainPhotoGallery>[1]};
        const extraPhotoMarkup=render.renderMountainPhotoGallery(mountain.name,research.photos||[],import.meta.env.BASE_URL);
        const researchMarkup=render.renderMountainEnrichmentMarkup(enrichment as Parameters<typeof render.renderMountainEnrichmentMarkup>[0]);
        const current=target.querySelector('.mt-detail-extra');
        current?.replaceWith(document.createRange().createContextualFragment(`${extraPhotoMarkup}${researchMarkup}`));
      }).catch(()=>{
        if(target.dataset.mountainId!==mountain.id||detailGenerations.get(target)!==generation)return;
        const current=target.querySelector<HTMLElement>('.mt-detail-extra');
        if(!current)return;
        current.replaceChildren();
        const message=document.createElement('p');
        message.textContent='山岳資料暫時未能載入；基本位置及登山連結仍可使用。';
        const retry=document.createElement('button');
        retry.type='button';
        retry.className='mt-research-retry';
        retry.textContent='重試載入';
        retry.addEventListener('click',loadResearch,{once:true});
        current.append(message,retry);
      });
    };
    loadResearch();
  }
  let dialogSnapshot:{center:L.LatLng;zoom:number;x:number;y:number;returnFocus:HTMLElement|null;mountainId:string}|undefined;
  function closeDetailDialog(restoreView=true){
    if(dialog.hidden)return;
    dialog.hidden=true;
    detailGenerations.set(dialogDetail,(detailGenerations.get(dialogDetail)||0)+1);
    dialogDetail.removeAttribute('data-mountain-id');
    dialogDetail.replaceChildren();
    document.body.classList.remove('mt-mountain-detail-open');
    const snapshot=dialogSnapshot;dialogSnapshot=undefined;
    if(snapshot&&restoreView){
      window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
        if(!map.getContainer().isConnected)return;
        map.closePopup();
        map.setView(snapshot.center,snapshot.zoom,{animate:false});
        if(window.matchMedia('(max-width:760px)').matches)mapFrame.scrollIntoView({block:'center',behavior:'smooth'});
        else window.scrollTo(snapshot.x,snapshot.y);
        paintSelection();refreshMountainLabels();
      }));
    }
    get<HTMLElement>('.mt-map').focus({preventScroll:true});
  }
  const clearDialogHistory=()=>{
    if(!history.state?.mountainDialog)return;
    const next={...history.state};delete next.mountainDialog;
    history.replaceState(next,'',location.href);
  };
  const dismissDialog=()=>{clearDialogHistory();closeDetailDialog();};
  dialogClose.addEventListener('click',dismissDialog);
  dialog.addEventListener('click',event=>{if(event.target===dialog)dismissDialog();});
  const onDialogKey=(event:KeyboardEvent)=>{
    if(dialog.hidden||event.defaultPrevented)return;
    if(event.key==='Escape'){event.preventDefault();dismissDialog();}
    else if(event.key==='Tab'){
      const focusables=Array.from(dialog.querySelectorAll<HTMLElement>('button,a[href],input,select,[tabindex]:not([tabindex="-1"])')).filter(el=>!el.hasAttribute('disabled'));
      if(!focusables.length)return;
      const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  };
  document.addEventListener('keydown',onDialogKey);
  function openDetailDialog(mountain:JapaneseMountain,trigger:HTMLElement,recordHistory=true){
    const center=map.getCenter();dialogSnapshot={center:L.latLng(center.lat,center.lng),zoom:map.getZoom(),x:window.scrollX,y:window.scrollY,returnFocus:trigger,mountainId:mountain.id};
    if(recordHistory)history.pushState({...history.state,mountainDialog:mountain.id},'',location.href);
    renderDetail(mountain,dialogDetail);dialog.hidden=false;document.body.classList.add('mt-mountain-detail-open');
    dialog.querySelector<HTMLElement>('.mt-detail-title')?.focus({preventScroll:true});
  }
  function locateMountain(mountain:JapaneseMountain,fromDialog=false){
    if(fromDialog&&!dialog.hidden){
      closeDetailDialog();
      const next={...history.state};delete next.mountainDialog;next.mountainMap=mountain.id;
      history.pushState(next,'',location.href);
      return;
    }
    map.setView([mountain.latitude,mountain.longitude],Math.max(map.getZoom(),9),{animate:false});
    markers.get(mountain.id)?.openPopup();
    paintSelection();refreshMountainLabels();
    const mapElement=get<HTMLElement>('.mt-map');
    if(window.matchMedia('(max-width:760px)').matches)mapFrame.scrollIntoView({block:'start',behavior:'smooth'});
    mapElement.focus({preventScroll:true});
  }
  const onMountainHistory=()=>{
    const mountainId=history.state?.mountainDialog;
    const mountain=typeof mountainId==='string'?data.find(item=>item.id===mountainId):undefined;
    if(mountain){
      if(dialog.hidden)openDetailDialog(mountain,get<HTMLElement>('.mt-map'),false);
    }else if(!dialog.hidden)closeDetailDialog();
  };
  window.addEventListener('popstate',onMountainHistory);
  function choose(mountain:JapaneseMountain,source:'list'|'marker',focus:boolean){
    selected=mountain;
    if(!markers.has(mountain.id)){query='';search.value='';area='全部區域';areaSelect.value=area;render();}
    picker?.setCurrent(mountain.id);renderDetail(mountain);paintSelection();updateUrl();
    map.setView([mountain.latitude,mountain.longitude],Math.max(map.getZoom(),9),{animate:false});
    markers.get(mountain.id)?.openPopup();
    refreshMountainLabels();
    if(focus){
      const heading=detail.querySelector<HTMLElement>('.mt-detail-title')!;
      const mobile=window.matchMedia('(max-width:760px)').matches;
      if(source==='list'){
        heading.focus({preventScroll:true});
        if(mobile){mapFrame.scrollIntoView({block:'start',behavior:'smooth'});get<HTMLElement>('.mt-map').focus({preventScroll:true});}
        else heading.scrollIntoView?.({block:'nearest'});
      }else if(mobile){mapFrame.scrollIntoView({block:'start',behavior:'smooth'});get<HTMLElement>('.mt-map').focus({preventScroll:true});}
      else{heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'nearest'});}
    }
  }
  picker=bindMountainPicker(get<HTMLElement>('.mt-picker'),data,id=>{const mountain=data.find(item=>item.id===id);if(mountain)choose(mountain,'list',true);});
  picker.setCurrent(selected?.id??null);
  const mountainSearchCache=new WeakMap<JapaneseMountain,string>();
  const mountainEntries=new Map<string,{li:HTMLLIElement;button:HTMLButtonElement;marker:L.Marker}>();
  const activeLayerMarkers=new Set<L.Marker>();
  function render(fit=false){
    const normalized=normalize(query);
    let mountains=data.filter(m=>{
      if(area!=='全部區域'&&m.region!==area)return false;
      if(!normalized)return true;
      let text=mountainSearchCache.get(m);
      if(text===undefined){
        text=normalize(`${m.name} ${m.region} ${m.prefecture}`);
        mountainSearchCache.set(m,text);
      }
      return text.includes(normalized);
    });
    mountains.sort(order==='high'?(a,b)=>b.heightMeters-a.heightMeters||Number(a.id.slice(1))-Number(b.id.slice(1)):(a,b)=>Number(a.id.slice(1))-Number(b.id.slice(1)));
    markers.clear();listButtons.clear();activeListButton=undefined;
    const listFragment=document.createDocumentFragment();
    const nextMarkers=new Set<L.Marker>();
    for(const mountain of mountains){
      let entry=mountainEntries.get(mountain.id);
      if(!entry){
        const number=mountainNumber(mountain.id);
        const button=document.createElement('button');button.type='button';button.className='mt-list-item';button.dataset.mountain=mountain.id;button.setAttribute('aria-pressed',String(mountain.id===selected?.id));
        button.innerHTML=`<span class="mt-list-name">#${number} · ${esc(mountain.name)}</span><span class="mt-list-meta">${esc(mountain.region)} · ${mountain.heightMeters.toLocaleString('zh-Hant')} m</span>`;
        button.addEventListener('click',()=>choose(mountain,'list',true));
        const li=document.createElement('li');li.append(button);
        const marker=L.marker([mountain.latitude,mountain.longitude],{keyboard:true,title:`#${number} · ${mountain.name} · ${mountain.heightMeters.toLocaleString()}公尺`,alt:`#${number} · ${mountain.name}，標高${mountain.heightMeters}公尺`,
          icon:L.divIcon({className:'mt-marker',html:`<span class="mt-pin-wrap" aria-hidden="true"><svg viewBox="0 0 32 40" focusable="false"><path class="mt-pin-path" d="M16 39S3 22.7 3 14a13 13 0 1 1 26 0c0 8.7-13 25-13 25Z"/><circle cx="16" cy="14" r="10.5"/><text class="mt-marker-number" x="16" y="17.5">${number}</text></svg></span><span class="mt-mountain-label" aria-hidden="true">${esc(mountain.name)}</span>`,iconSize:[32,40],iconAnchor:[16,39]})});
        const popupPhoto=(mountainPhotos as Record<string,{src:string;alt:string}>)[mountain.id];
        const popupPhotoMarkup=popupPhoto?`<img class="mt-popup-thumbnail" src="${esc(import.meta.env.BASE_URL+popupPhoto.src.replace(/^\//,''))}" alt="${esc(popupPhoto.alt)}" width="56" height="42" loading="lazy" decoding="async">`:'';
        marker.bindPopup(`<div class="mt-map-popup"><div class="mt-map-popup-heading${popupPhotoMarkup?' has-thumbnail':''}">${popupPhotoMarkup}<div class="mt-map-popup-copy"><strong>#${number} · ${esc(mountain.name)}</strong><span>標高 ${mountain.heightMeters.toLocaleString('zh-Hant')} m · ${esc(mountain.region)}</span></div></div><button type="button" class="mt-popup-detail" data-mountain-id="${esc(mountain.id)}">查看完整山峰資料</button><a class="mt-popup-street-view" href="${googleMapsStreetViewUrl(mountain.latitude,mountain.longitude)}" target="_blank" rel="noopener noreferrer">附近 360° 街景 ↗</a></div>`,{closeButton:true,autoPan:true,keepInView:true,autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
        marker.on('click',()=>choose(mountain,'marker',false));
        entry={li,button,marker};
        mountainEntries.set(mountain.id,entry);
      }
      entry.button.setAttribute('aria-pressed',String(mountain.id===selected?.id));
      listButtons.set(mountain.id,entry.button);
      listFragment.append(entry.li);
      markers.set(mountain.id,entry.marker);
      nextMarkers.add(entry.marker);
    }
    if(typeof markerLayer.removeLayer==='function'){
      for(const previous of activeLayerMarkers){
        if(!nextMarkers.has(previous)){
          markerLayer.removeLayer(previous);
          activeLayerMarkers.delete(previous);
        }
      }
      for(const next of nextMarkers){
        if(!activeLayerMarkers.has(next)){
          markerLayer.addLayer(next);
          activeLayerMarkers.add(next);
        }
      }
    }else{
      markerLayer.clearLayers();
      activeLayerMarkers.clear();
      for(const next of nextMarkers){
        markerLayer.addLayer(next);
        activeLayerMarkers.add(next);
      }
    }
    if(mountains.length)list.replaceChildren(listFragment);
    else{const li=document.createElement('li');li.className='mt-empty';li.textContent='沒有符合條件的山峰，試試其他名稱或區域。';list.replaceChildren(li);}
    listCount.textContent=`${mountains.length} / ${data.length} 座`;
    status.textContent=`顯示 ${mountains.length} 座名山${selected&& !mountains.includes(selected)?'；所選山峰不在目前篩選結果內':''}`;
    if(fit&&mountains.length)map.fitBounds(L.latLngBounds(mountains.map(m=>L.latLng(m.latitude,m.longitude))),{padding:[20,20],maxZoom:7,animate:false});
    paintSelection();updateUrl();refreshMountainLabels();
  }
  search.addEventListener('input',()=>{query=search.value.trim();render(true);});
  settingsForm.addEventListener('submit',event=>{event.preventDefault();query=search.value.trim();render(true);closeSettings();});
  areaSelect.addEventListener('change',()=>{area=areaSelect.value;render(true);closeSettings();});
  sort.addEventListener('change',()=>{order=sort.value;render(false);closeSettings();});
  get<HTMLButtonElement>('.mt-reset').addEventListener('click',()=>{query='';search.value='';area='全部區域';areaSelect.value=area;order='name';sort.value=order;render();fitJapan();closeSettings();});
  if(selected)map.setView([selected.latitude,selected.longitude],9,{animate:false});
  else fitJapan();
  render();
  unbindMapRefresh=bindAtlasMapRefresh(get<HTMLButtonElement>('.atlas-map-refresh'),resetMountainMap);
  if(selected){renderDetail(selected);paintSelection();markers.get(selected.id)?.openPopup();refreshMountainLabels();}
  let observedInitialResize=false;
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{
    if(!observedInitialResize){observedInitialResize=true;return;}
    map.invalidateSize({pan:false});
  }):undefined;
  resize?.observe(get('.mt-map'));mounted.set(root,()=>{detail.querySelectorAll('iframe').forEach(frame=>frame.remove());dialogDetail.querySelectorAll('iframe').forEach(frame=>frame.remove());window.removeEventListener('atlas-reading-change',onReadingChange);unbindMapOverlayDismissal();unbindUserLocation();if(labelFrame)cancelAnimationFrame(labelFrame);resize?.disconnect();unbindMapRefresh();picker?.destroy();document.removeEventListener('click',onPopupDetailClick,true);mapFrame.removeEventListener('click',onPopupCloseButton,true);document.body.classList.remove('mt-mountain-detail-open');document.removeEventListener('fullscreenchange',onFullscreenChange);document.removeEventListener('keydown',onFullscreenKey);document.removeEventListener('keydown',onDialogKey);window.removeEventListener('popstate',onMountainHistory);if(mapFrame.classList.contains('mt-map-expanded'))setFallbackFullscreen(false);basemap.destroy();map.remove();});
}
