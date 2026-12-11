import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import {JAPAN_100_MOUNTAINS, type JapaneseMountain, type JapaneseMountainVideo} from './mountain-data';
import {bindMountainPicker,type MountainPicker} from './mountain-map-picker';
import {visibleMountainLabels,type MountainLabelCandidate} from './mountain-map-labels';
import {escapeHtml as esc, normalize} from './ui';
import {countViewedContent, isContentViewed, markContentViewed} from './memory';
import {createStaticYoutubeThumbnail} from './youtube-poster';
import './mountain-map.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
const GUIDE_INDEX='https://tozangoods.com/hyakumeizan-guide/';
const YAMAP_LIST='https://yamap.com/magazine/13715';
const GSI_PAGE='https://www.gsi.go.jp/kihonjohochousa/kihonjohochousa41139.html';
const GSI_TERMS='https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html';
const GUIDE_SEARCH=(name:string)=>`https://tozangoods.com/?s=${encodeURIComponent(name.replace(/[（(].*?[）)]/g,''))}`;
const VIDEO_ID=/^[\w-]{11}$/;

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
    <div class="mt-heading"><div><p class="mt-eyebrow">JAPAN · 100 SUMMITS</p><h1 id="mt-title">日本百名山互動地圖</h1><p>深田久彌選定的固定100座。點選地圖山峰，查看位置、標高、登山路線資料與已核實的登山影片。</p></div><span class="mt-count"><strong>100</strong><span>座名山</span></span></div>
    <div class="mt-controls"><label class="mt-search-label">搜尋山名或地區<input class="mt-search" type="search" placeholder="例如：富士山、北海道" autocomplete="off" aria-label="搜尋百名山"></label>
      <label>區域<select class="mt-area"><option value="全部區域">全部區域</option>${areas.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join('')}</select></label>
      <label>排序<select class="mt-sort"><option value="name">山名順序</option><option value="high">標高由高至低</option></select></label>
      <button type="button" class="mt-reset">重設日本全圖</button></div>
    <p class="mt-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <div class="mt-workspace"><div class="mt-map-column"><div class="mt-map-frame"><button type="button" class="mt-fullscreen" aria-label="展開地圖" title="展開地圖" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/></svg></button><div class="mt-picker-slot"><div class="mt-picker"></div></div><div class="mt-map" role="region" aria-label="日本百名山地形互動地圖" aria-describedby="mt-map-help" tabindex="0"></div></div>
      <p class="mt-note" id="mt-map-help">放大地圖可查看山名；山峰密集時再放大，會顯示更多名稱。使用左上角「選百名山」或下方目錄選山，即可查看標高、所在地、登山路線與影片。縮小地圖時，數字代表附近山峰數。</p></div>
      <div class="mt-side"><section class="mt-detail" aria-label="所選山峰資訊"><p class="mt-placeholder">從地圖或下方目錄選一座山，查看標高、所在地、登山指南及影片。</p></section>
        <section class="mt-directory" aria-labelledby="mt-list-title"><div class="mt-list-heading"><h2 id="mt-list-title">山峰目錄</h2><span class="mt-list-count"></span></div><div class="mt-reading-progress"><span class="mt-read-progress" role="status" aria-live="polite"></span><button type="button" class="mt-next-unread">下一座未看</button></div><ul class="mt-list"></ul></section></div></div>
    <div class="mt-detail-dialog" hidden role="dialog" aria-modal="true" aria-label="山峰詳細資料"><div class="mt-detail-dialog-panel"><button type="button" class="mt-dialog-close" aria-label="關閉山峰詳細資料">關閉</button><section class="mt-dialog-detail mt-detail" aria-label="山峰詳細資料"></section></div></div>
    <section class="mt-climbers" aria-labelledby="mt-climbers-title"><div class="mt-section-heading"><div><p class="mt-eyebrow">HIKING STORIES</p><h2 id="mt-climbers-title">女性登山者的百名山紀錄</h2></div><p>只列出有來源可核實的進度；其他登山影片不代表已完登。</p></div>
      <div class="mt-climber-grid">
        <article class="mt-climber"><h3>安涼奈（アリョーナ）</h3><p>山と溪谷Online訪談記載，她從開始登山約兩年半完成日本百名山，之後再挑戰其他名山。</p><p><a href="https://www.yamakei-online.com/yk/issue/columbia_enjoymountain3-3/" target="_blank" rel="noopener noreferrer">閱讀訪談</a><a href="https://www.youtube.com/@aryon_yama" target="_blank" rel="noopener noreferrer">YouTube 頻道</a></p></article>
        <article class="mt-climber"><h3>あどちゃんねる</h3><p>她在2023年以富士山作為日本百名山完登的最後一座；播放清單內亦有可對照山名的登山影片。</p><p><a class="mt-story-video" data-preview-id="wlvH7Y_-ETU" href="https://www.youtube.com/watch?v=wlvH7Y_-ETU" target="_blank" rel="noopener noreferrer">完登富士山影片</a><a class="mt-story-video" data-preview-id="QiIlCIpYHcw" href="https://www.youtube.com/playlist?list=PLZ96RvWv81zvc5DROKMkHHcVCQmmAjYa5" target="_blank" rel="noopener noreferrer">百名山播放清單（首片封面）</a><a class="mt-story-video" data-preview-id="WhUFqOpC1mE" href="https://www.youtube.com/watch?v=WhUFqOpC1mE" target="_blank" rel="noopener noreferrer">日本縱走影片</a><a href="https://www.instagram.com/ad.nyan/" target="_blank" rel="noopener noreferrer">Instagram 自介</a></p></article>
        <article class="mt-climber"><h3>ちょまるの登山ちゃんねる</h3><p>已核實到她的百名山甲武信岳登山影片；沒有足夠來源證明她已完成百名山。</p><p><a class="mt-story-video" data-preview-id="FR5Bdz647NA" href="https://www.youtube.com/watch?v=FR5Bdz647NA" target="_blank" rel="noopener noreferrer">甲武信岳登山影片</a><a href="https://www.youtube.com/@chomayama" target="_blank" rel="noopener noreferrer">YouTube 頻道</a></p></article>
      </div></section>
    <details class="mt-sources"><summary>名單、地圖與登山資料來源</summary>
      <p>百名山名單依 <a href="${YAMAP_LIST}" target="_blank" rel="noopener noreferrer">YAMAP「日本百名山一覧」</a>。這是深田久彌選定的固定100座，不是即時排行榜。</p>
      <p>山頂標高、座標與都道府縣以 <a href="${GSI_PAGE}" target="_blank" rel="noopener noreferrer">日本國土地理院 2026年3月31日版山岳資料</a>核對（<a href="${GSI_TERMS}" target="_blank" rel="noopener noreferrer">資料使用條款</a>）。</p>
      <p>逐山按鈕連到<a href="${GUIDE_INDEX}" target="_blank" rel="noopener noreferrer">百名山登山指南索引</a>及該山搜尋結果，查看登山口、不同路線、交通、山屋與適用時的纜車資訊。路線管制、天候、山屋營業和交通時刻會隨季節改變，出發前請再查當地營運單位或主管機關公告。</p>
      <p>逐山影片僅在播放清單標題明確提到該山時才附上；沒有核實影片時提供的是 YouTube 搜尋入口，不代表已核實對應影片。按「載入影片」後才會向 YouTube 連線。</p>
      <p>地形底圖使用<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">國土地理院地理院圖磚</a>的色別標高圖（縮放5–15）和<a href="https://www.gsi.go.jp/bousaichiri/hillshademap.html" target="_blank" rel="noopener noreferrer">陰影起伏圖</a>，並在較近比例尺以淡色地圖線條輔助呈現等高線和地名；圖層經透明度疊加顯示，並非地理院原始成圖。色別標高圖的海域部使用海上保安廳海洋情報部資料。利用規則見<a href="${GSI_TERMS}" target="_blank" rel="noopener noreferrer">國土地理院內容利用規約</a>。</p>
      <p>人物進度來源：<a href="https://www.instagram.com/ad.nyan/" target="_blank" rel="noopener noreferrer">あど公開Instagram自介</a>記載2023年9月完登；她的官方影片以「女ひとり」介紹日本縱走。<a href="https://www.youtube.com/watch?v=WhUFqOpC1mE" target="_blank" rel="noopener noreferrer">日本縱走影片</a>。<a href="https://www.youtube.com/watch?v=FR5Bdz647NA" target="_blank" rel="noopener noreferrer">ちょまる的甲武信岳影片</a>只支持該次登山紀錄，沒有宣稱她已完登百名山。</p>
    </details>
  </section>`;
  root.querySelectorAll<HTMLAnchorElement>('.mt-story-video').forEach(link=>{
    const title=link.textContent?.trim()||'YouTube 影片';
    const poster=createStaticYoutubeThumbnail(link.dataset.previewId||'',title);
    if(!poster)return;
    const label=document.createElement('span');label.className='mt-story-video-label';label.textContent=title;
    link.replaceChildren(poster,label);
  });
  const get=<T extends Element>(selector:string)=>root.querySelector<T>(selector)!;
  const search=get<HTMLInputElement>('.mt-search'),areaSelect=get<HTMLSelectElement>('.mt-area'),sort=get<HTMLSelectElement>('.mt-sort');
  const status=get<HTMLElement>('.mt-status'),detail=get<HTMLElement>('.mt-detail'),dialog=get<HTMLElement>('.mt-detail-dialog'),dialogDetail=get<HTMLElement>('.mt-dialog-detail'),dialogClose=get<HTMLButtonElement>('.mt-dialog-close'),list=get<HTMLUListElement>('.mt-list'),listCount=get<HTMLElement>('.mt-list-count'),readProgress=get<HTMLElement>('.mt-read-progress'),nextUnread=get<HTMLButtonElement>('.mt-next-unread');
  const mapFrame=get<HTMLElement>('.mt-map-frame'),fullscreenButton=get<HTMLButtonElement>('.mt-fullscreen');
  let picker:MountainPicker|undefined;
  search.value=query;areaSelect.value=area;sort.value=order;
  const map=L.map(get<HTMLElement>('.mt-map'),{scrollWheelZoom:false,minZoom:4,maxZoom:17,zoomControl:true});
  map.attributionControl.setPrefix(false);
  const gsiAttribution='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">出典：國土地理院・地理院圖磚</a>';
  map.createPane('mt-relief-pane');map.getPane('mt-relief-pane')!.style.zIndex='200';
  map.createPane('mt-shade-pane');map.getPane('mt-shade-pane')!.style.zIndex='205';
  map.createPane('mt-contour-pane');map.getPane('mt-contour-pane')!.style.zIndex='210';
  L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/relief/{z}/{x}/{y}.png',{pane:'mt-relief-pane',minZoom:5,maxZoom:17,maxNativeZoom:15,attribution:gsiAttribution}).addTo(map);
  L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/hillshademap/{z}/{x}/{y}.png',{pane:'mt-shade-pane',minZoom:4,maxZoom:17,maxNativeZoom:16,opacity:0.38,attribution:gsiAttribution}).addTo(map);
  L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{pane:'mt-contour-pane',minZoom:9,maxZoom:17,maxNativeZoom:18,opacity:0.24,attribution:gsiAttribution}).addTo(map);
  const clusters=L.markerClusterGroup({showCoverageOnHover:false,spiderfyOnMaxZoom:true,zoomToBoundsOnClick:false,animate:false,disableClusteringAtZoom:8,maxClusterRadius:34,
    iconCreateFunction:cluster=>L.divIcon({className:'mt-cluster',html:`<span>${cluster.getChildCount()}</span>`,iconSize:[42,42]})});
  map.addLayer(clusters);
  const markers=new Map<string,L.Marker>();
  const allBounds=L.latLngBounds(data.map(m=>L.latLng(m.latitude,m.longitude)));
  const fitJapan=()=>map.fitBounds(allBounds,{padding:[18,18],maxZoom:5,animate:false});
  let labelFrame=0;
  const refreshMountainLabels=()=>{
    if(labelFrame)cancelAnimationFrame(labelFrame);
    // Markercluster can replace marker elements during zoom and movement; measure after it settles.
    labelFrame=requestAnimationFrame(()=>{
      labelFrame=0;
      const container=map.getContainer();
      if(!container?.isConnected)return;
      const bounds=container.getBoundingClientRect();
      const candidates:MountainLabelCandidate[]=[];
      const labels=new Map<string,HTMLElement>();
      for(const [id,marker] of markers){
        const element=marker.getElement(),label=element?.querySelector<HTMLElement>('.mt-mountain-label');
        if(!element||!label)continue;
        labels.set(id,label);label.classList.remove('is-visible','is-top','is-right','is-left');
        if(map.getZoom()<8&&id!==selected?.id)continue;
        candidates.push({id,label:label.getBoundingClientRect(),pin:element.getBoundingClientRect(),selected:id===selected?.id});
      }
      const obstacles=Array.from(mapFrame.querySelectorAll<HTMLElement>('.mt-picker-slot,.mt-fullscreen,.leaflet-control-zoom,.leaflet-control-attribution'))
        .map(element=>element.getBoundingClientRect());
      for(const [id,side] of visibleMountainLabels(candidates,bounds,obstacles)){
        const label=labels.get(id);label?.classList.add('is-visible');
        if(side!=='bottom')label?.classList.add(`is-${side}`);
      }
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
  map.on('zoomend',refreshMountainLabels);
  map.on('moveend',refreshMountainLabels);

  function updateUrl(){
    const url=new URL(location.href);
    for(const [key,value] of Object.entries({mount:selected?.id||'',area:area==='全部區域'?'':area,q:query,sort:order==='name'?'':order})){
      if(value)url.searchParams.set(key,value);else url.searchParams.delete(key);
    }
    history.replaceState(history.state,'',url);
  }
  function updateReadProgress(){
    const viewed=countViewedContent('mountain',data.map(mountain=>mountain.id));
    readProgress.textContent=`已看 ${viewed} / ${data.length} 座`;
    nextUnread.disabled=viewed>=data.length;
    nextUnread.textContent=viewed>=data.length?`已看完 ${data.length} 座`:'下一座未看';
  }
  function paintSelection(){
    for(const [id,marker] of markers){
      marker.getElement()?.classList.toggle('mt-active',id===selected?.id);
      marker.getElement()?.classList.toggle('mt-read',isContentViewed('mountain',id));
      marker.setZIndexOffset(id===selected?.id?1000:0);
    }
    list.querySelectorAll<HTMLButtonElement>('[data-mountain]').forEach(button=>{
      const id=button.dataset.mountain||'',viewed=isContentViewed('mountain',id);
      button.setAttribute('aria-pressed',String(id===selected?.id));button.classList.toggle('is-read',viewed);
      const badge=button.querySelector<HTMLElement>('.mt-list-visit');if(badge){badge.textContent=viewed?'已看':'未看';badge.classList.toggle('is-read',viewed);badge.classList.toggle('is-unread',!viewed);}
    });
    updateReadProgress();
  }
  function renderDetail(mountain:JapaneseMountain,target:HTMLElement=detail){
    const mapUrl=`https://www.google.com/maps/search/?api=1&query=${mountain.latitude},${mountain.longitude}`;
    const videos:JapaneseMountainVideo[]=[...(mountain.videoId?[{videoId:mountain.videoId,videoTitle:mountain.videoTitle||mountain.name}]:[]),...(mountain.additionalVideos||[])].filter(video=>VIDEO_ID.test(video.videoId));
    const videoMarkup=videos.length?videos.map((video,index)=>{
      const title=video.videoTitle||mountain.name;
      const channel=video.channelName&&video.channelUrl?`<p class="mt-video-channel">頻道：<a href="${esc(video.channelUrl)}" target="_blank" rel="noopener noreferrer">${esc(video.channelName)}（YouTube）</a></p>`:'';
      return `<div class="mt-video-entry"><p class="mt-video-title">${esc(title)}</p>${channel}<div class="mt-video-actions"><button type="button" class="mt-play-video" data-video-index="${index}">載入影片</button><a href="https://www.youtube.com/watch?v=${encodeURIComponent(video.videoId)}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟</a></div><div class="mt-player-slot" aria-live="polite"></div></div>`;
    }).join(''):`<p class="mt-no-video">目前沒有核實到標題明確對應這座山的影片。</p><a class="mt-playlist-link" href="https://www.youtube.com/results?search_query=${encodeURIComponent(mountain.name+' 登山')}" target="_blank" rel="noopener noreferrer">搜尋此山的登山影片</a><a class="mt-playlist-link" href="https://www.youtube.com/playlist?list=PLZ96RvWv81zvc5DROKMkHHcVCQmmAjYa5" target="_blank" rel="noopener noreferrer">瀏覽あどちゃんねる百名山播放清單</a>`;
    target.innerHTML=`<p class="mt-detail-kicker">${esc(mountain.region)} · ${esc(mountain.prefecture)}</p><h2 class="mt-detail-title" tabindex="-1">${esc(mountain.name)}</h2><p class="mt-elevation">${mountain.heightMeters.toLocaleString('zh-Hant')}<span> 公尺</span></p>
      <p class="mt-coordinate">山頂座標：${mountain.latitude.toFixed(5)}°N, ${mountain.longitude.toFixed(5)}°E</p>
      <div class="mt-actions"><a href="${mapUrl}" target="_blank" rel="noopener noreferrer">地圖定位</a><a href="${GUIDE_SEARCH(mountain.name)}" target="_blank" rel="noopener noreferrer">查路線、交通、山屋及纜車</a></div>
      <section class="mt-video"><h3>對應登山影片</h3>${videoMarkup}</section>`;
    target.querySelectorAll<HTMLButtonElement>('.mt-play-video').forEach((play,index)=>{
      const video=videos[index];
      const slot=play.closest<HTMLElement>('.mt-video-entry')?.querySelector<HTMLElement>('.mt-player-slot');
      if(!video||!slot)return;
      const title=video.videoTitle||mountain.name;
      const poster=createStaticYoutubeThumbnail(video.videoId,title);
      if(poster){const label=document.createElement('span');label.className='mt-play-video-label';label.textContent='點擊封面載入播放';play.replaceChildren(poster,label);play.setAttribute('aria-label',`點擊封面載入並播放${title}`);}
      bindMountainPlayer(play,slot,video.videoId,title);
    });
  }
  let dialogSnapshot:{center:L.LatLng;zoom:number;x:number;y:number;returnFocus:HTMLElement|null;mountainId:string}|undefined;
  function closeDetailDialog(){
    if(dialog.hidden)return;
    dialog.hidden=true;
    document.body.classList.remove('mt-mountain-detail-open');
    const snapshot=dialogSnapshot;dialogSnapshot=undefined;
    if(snapshot){
      window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
        if(!map.getContainer().isConnected)return;
        const center=map.getCenter();
        if(map.getZoom()!==snapshot.zoom||!center.equals(snapshot.center))map.setView(snapshot.center,snapshot.zoom,{animate:false});
        window.scrollTo(snapshot.x,snapshot.y);
        const previewMarker=markers.get(snapshot.mountainId);
        if(previewMarker&&!previewMarker.isPopupOpen())previewMarker.openPopup();
        paintSelection();refreshMountainLabels();
      }));
    }
    (snapshot?.returnFocus||get<HTMLElement>('.mt-map')).focus({preventScroll:true});
  }
  dialogClose.addEventListener('click',closeDetailDialog);
  dialog.addEventListener('click',event=>{if(event.target===dialog)closeDetailDialog();});
  const onDialogKey=(event:KeyboardEvent)=>{
    if(dialog.hidden)return;
    if(event.key==='Escape'){event.preventDefault();closeDetailDialog();}
    else if(event.key==='Tab'){
      const focusables=Array.from(dialog.querySelectorAll<HTMLElement>('button,a[href],input,select,[tabindex]:not([tabindex="-1"])')).filter(el=>!el.hasAttribute('disabled'));
      if(!focusables.length)return;
      const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  };
  document.addEventListener('keydown',onDialogKey);
  function openDetailDialog(mountain:JapaneseMountain,trigger:HTMLElement){
    const center=map.getCenter();dialogSnapshot={center:L.latLng(center.lat,center.lng),zoom:map.getZoom(),x:window.scrollX,y:window.scrollY,returnFocus:trigger,mountainId:mountain.id};
    renderDetail(mountain,dialogDetail);dialog.hidden=false;document.body.classList.add('mt-mountain-detail-open');
    dialog.querySelector<HTMLElement>('.mt-detail-title')?.focus({preventScroll:true});
  }
  function choose(mountain:JapaneseMountain,source:'list'|'marker',focus:boolean){
    selected=mountain;
    markContentViewed('mountain',mountain.id);
    if(!markers.has(mountain.id)){query='';search.value='';area='全部區域';areaSelect.value=area;render();}
    picker?.setCurrent(mountain.id);renderDetail(mountain);paintSelection();updateUrl();
    // Choosing information from either list must not alter the user's map view.
    // Marker clicks already open their own popup; disabling popup auto-pan keeps that view too.
    refreshMountainLabels();
    if(focus){
      const heading=detail.querySelector<HTMLElement>('.mt-detail-title')!;
      const mobile=window.matchMedia('(max-width:760px)').matches;
      if(source==='list'){
        heading.focus({preventScroll:true});
        if(mobile)detail.scrollIntoView?.({block:'start',behavior:'smooth'});
        else heading.scrollIntoView?.({block:'nearest'});
      }else if(mobile){mapFrame.scrollIntoView({block:'start',behavior:'smooth'});get<HTMLElement>('.mt-map').focus({preventScroll:true});}
      else{heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'nearest'});}
    }
  }
  picker=bindMountainPicker(get<HTMLElement>('.mt-picker'),data,id=>{const mountain=data.find(item=>item.id===id);if(mountain)choose(mountain,'list',true);});
  picker.setCurrent(selected?.id??null);
  clusters.on('clusterclick',event=>{
    const cluster=event.layer as L.MarkerCluster;
    if(map.getZoom()<8)map.fitBounds(cluster.getBounds(),{padding:[28,28],maxZoom:10,animate:false});
  });
  function render(fit=false){
    const normalized=normalize(query);
    let mountains=data.filter(m=>(area==='全部區域'||m.region===area)&&(!normalized||normalize(`${m.name} ${m.region} ${m.prefecture}`).includes(normalized)));
    mountains.sort(order==='high'?(a,b)=>b.heightMeters-a.heightMeters||a.name.localeCompare(b.name,'ja'):(a,b)=>a.name.localeCompare(b.name,'ja'));
    clusters.clearLayers();markers.clear();list.replaceChildren();
    for(const mountain of mountains){
      const button=document.createElement('button');button.type='button';button.className='mt-list-item';button.dataset.mountain=mountain.id;button.setAttribute('aria-pressed',String(mountain.id===selected?.id));
      const viewed=isContentViewed('mountain',mountain.id);
      button.innerHTML=`<span class="mt-list-name">${esc(mountain.name)}<span class="mt-list-visit ${viewed?'is-read':'is-unread'}">${viewed?'已看':'未看'}</span></span><span class="mt-list-meta">${esc(mountain.region)} · ${mountain.heightMeters.toLocaleString('zh-Hant')} m</span>`;
      button.addEventListener('click',()=>choose(mountain,'list',true));const li=document.createElement('li');li.append(button);list.append(li);
      const marker=L.marker([mountain.latitude,mountain.longitude],{keyboard:true,title:`${mountain.name} · ${mountain.heightMeters.toLocaleString()}公尺`,alt:`${mountain.name}，標高${mountain.heightMeters}公尺`,
        icon:L.divIcon({className:'mt-marker',html:`<span class="mt-pin-wrap" aria-hidden="true"><svg viewBox="0 0 32 40" focusable="false"><path class="mt-pin-path" d="M16 39S3 22.7 3 14a13 13 0 1 1 26 0c0 8.7-13 25-13 25Z"/><circle cx="16" cy="14" r="4.5"/></svg></span><span class="mt-mountain-label" aria-hidden="true">${esc(mountain.name)}</span>`,iconSize:[32,40],iconAnchor:[16,39]})});
      marker.bindPopup(`<div class="mt-map-popup"><strong>${esc(mountain.name)}</strong><span>標高 ${mountain.heightMeters.toLocaleString('zh-Hant')} m · ${esc(mountain.region)}</span><button type="button" class="mt-popup-detail">查看完整山峰資料</button></div>`,{closeButton:true,autoPan:false});
      marker.on('click',()=>{
        // A distinct pin must remain usable at the user's pinch-zoomed scale. Leaflet markercluster
        // only expands clusters, but preserve the exact view here as a guard against future handlers.
        const center=typeof map.getCenter==='function'?map.getCenter():undefined;
        const zoom=map.getZoom();
        choose(mountain,'marker',false);
        if(center)map.setView(center,zoom,{animate:false});
      });
      marker.on('popupopen',(event:any)=>{const button=(event.popup?.getElement?.()||document).querySelector('.mt-popup-detail') as HTMLButtonElement|null;button?.addEventListener('click',()=>openDetailDialog(mountain,button),{once:true});});
      markers.set(mountain.id,marker);clusters.addLayer(marker);
    }
    listCount.textContent=`${mountains.length} / ${data.length} 座`;
    status.textContent=`顯示 ${mountains.length} 座名山${selected&& !mountains.includes(selected)?'；所選山峰不在目前篩選結果內':''}`;
    if(!mountains.length){const li=document.createElement('li');li.className='mt-empty';li.textContent='沒有符合條件的山峰，試試其他名稱或區域。';list.append(li);}
    if(fit&&mountains.length)map.fitBounds(L.latLngBounds(mountains.map(m=>L.latLng(m.latitude,m.longitude))),{padding:[20,20],maxZoom:7,animate:false});
    paintSelection();updateUrl();refreshMountainLabels();
  }
  search.addEventListener('input',()=>{query=search.value.trim();render(true);});
  areaSelect.addEventListener('change',()=>{area=areaSelect.value;render(true);});
  sort.addEventListener('change',()=>{order=sort.value;render(false);});
  get<HTMLButtonElement>('.mt-reset').addEventListener('click',()=>{query='';search.value='';area='全部區域';areaSelect.value=area;order='name';sort.value=order;render();fitJapan();});
  nextUnread.addEventListener('click',()=>{
    const current=data.findIndex(mountain=>mountain.id===selected?.id);
    const ordered=[...data.slice(current+1),...data.slice(0,current+1)];
    const mountain=ordered.find(item=>!isContentViewed('mountain',item.id));
    if(mountain)choose(mountain,'list',true);
  });
  if(selected)markContentViewed('mountain',selected.id);
  render();
  if(selected){renderDetail(selected);paintSelection();map.setView([selected.latitude,selected.longitude],9,{animate:false});markers.get(selected.id)?.openPopup();refreshMountainLabels();}
  else fitJapan();
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;
  resize?.observe(get('.mt-map'));const onMemoryChange=()=>paintSelection();window.addEventListener('atlas-memory-change',onMemoryChange);mounted.set(root,()=>{if(labelFrame)cancelAnimationFrame(labelFrame);resize?.disconnect();picker?.destroy();window.removeEventListener('atlas-memory-change',onMemoryChange);document.body.classList.remove('mt-mountain-detail-open');document.removeEventListener('fullscreenchange',onFullscreenChange);document.removeEventListener('keydown',onFullscreenKey);document.removeEventListener('keydown',onDialogKey);if(mapFrame.classList.contains('mt-map-expanded'))setFallbackFullscreen(false);map.remove();});
}
