import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import {HERITAGE_DATA, filterHeritageSites, heritageKindLabel, type HeritageData, type HeritageSite, type HeritagePlace} from './heritage-data';
import {createHeritageDetails} from './heritage-details';
import {PREFECTURES} from './regions';
import {countViewedContent, isContentViewed, markContentViewed} from './memory';
import {escapeHtml as esc} from './ui';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import './heritage.css';
import './heritage-fullscreen.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
export function mountHeritage(root:HTMLElement,params:URLSearchParams,data:HeritageData=HERITAGE_DATA):void {
  mounted.get(root)?.();
  let kind=params.get('kind')==='natural'?'natural':params.get('kind')==='cultural'?'cultural':'all';
  let pref=PREFECTURES.some(p=>p.code===params.get('county'))?params.get('county')!:'';
  const arrivalPref=params.get('pref');
  let order=params.get('order')==='late'?'late':'early';
  let selected=data.sites.find(site=>site.id===params.get('site'));
  const component=params.has('place')?selected?.places[Number(params.get('place'))]:undefined;
  let selectedPlace=component&&(!arrivalPref||component.code===arrivalPref)?component:selected?.places.find(place=>place.code===arrivalPref)??selected?.places[0];
  // A foreign county query never assigns that county to the selected property.
  if(selected && arrivalPref && !selected.places.some(place=>place.code===arrivalPref)) {selected=undefined;selectedPlace=undefined;}
  root.innerHTML=`<section class="wh-page" aria-labelledby="wh-title">
    <div class="wh-heading"><div><h1 id="wh-title">日本世界遺產地圖</h1><p>從地圖或文字目錄選遺產，再看各縣的組成地點。</p></div><a href="/#regions">← 選都道府縣</a></div>
    <div class="wh-controls"><label>遺產類別<select class="wh-kind"><option value="all">全部遺產</option><option value="cultural">文化遺產</option><option value="natural">自然遺產</option></select></label>
    <label>都道府縣<select class="wh-pref"><option value="">全日本</option>${PREFECTURES.map(p=>`<option value="${p.code}">${esc(p.zh)}</option>`).join('')}</select></label>
    <label>排列<select class="wh-order"><option value="early">按列入年份（由早到近）</option><option value="late">按列入年份（由近到早）</option></select></label><button type="button" class="wh-reset">日本全圖</button></div>
    <p class="wh-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <div class="wh-workspace"><div class="wh-map-column"><div class="wh-map-frame"><div class="wh-map" id="wh-interactive-map" role="region" aria-label="日本世界遺產互動地圖" aria-describedby="wh-map-help"></div>
    <button type="button" class="wh-fullscreen" data-icon-only aria-label="全螢幕" aria-controls="wh-interactive-map" aria-pressed="false"><svg class="wh-expand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="wh-collapse" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0h5v5M21 21l-6-6m0 5v-5h5"/></svg></button></div>
    <p class="wh-note" id="wh-map-help"><span class="wh-legend-cultural">● 文化遺產</span> <span class="wh-legend-natural">● 自然遺產</span>。數字為聚合地點數；點數字可按名稱選取其中地點，或用加減鍵放大。位置相同的地點也可逐一選取。</p>
    <p class="wh-note">標記為本地組成地點的代表位置，並非整項遺產的邊界。可拖動、雙指或加減鍵縮放。</p></div>
    <div class="wh-reading"><section class="wh-selection" aria-label="選取遺產詳情"><p>選地圖標記或下方目錄，查看遺產與各縣介紹。</p></section>
    <section class="wh-directory" aria-labelledby="wh-list-title"><h2 id="wh-list-title">遺產文字目錄</h2><div class="wh-reading-progress"><span class="wh-read-progress" role="status" aria-live="polite"></span><button type="button" class="wh-next-unread">下一項未看</button></div><ul class="wh-list"></ul></section></div></div>
    <p class="wh-note wh-data-note">資料：UNESCO 世界遺產名錄${data.asOf?` · 更新至 ${esc(data.asOf)}`:''}。列入年份為首次列入名錄的年份；擴展另列。</p>
    <details class="wh-sources"><summary>地圖資料出處與授權</summary>
    <p>遺產名稱、列入年份、標準與組成地點資料來自 <a href="https://data.unesco.org/explore/assets/whc001/export/" target="_blank" rel="noopener noreferrer">UNESCO World Heritage Centre／UNESCO Data</a>（<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>）。本站將價值說明整理為中文摘要，並選取本地代表座標。</p>
    <p>座標核對參考國土交通省國土數值情報：<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A34-v1_2.html" target="_blank" rel="noopener noreferrer">世界文化遺產 A34</a>、<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A28.html" target="_blank" rel="noopener noreferrer">世界自然遺產 A28</a>，以及<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html" target="_blank" rel="noopener noreferrer">行政區域 N03</a>（CC BY 4.0）。A34／A28 來源標示非商業用途，分別依<a href="https://nlftp.mlit.go.jp/ksj/other/agreement.html" target="_blank" rel="noopener noreferrer">國土數值情報使用條款</a>及<a href="https://nlftp.mlit.go.jp/ksj/other/agreement_02.html" target="_blank" rel="noopener noreferrer">自然遺產資料條款</a>使用。</p>
    <p>地方代碼由<a href="https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress" target="_blank" rel="noopener noreferrer">國土地理院位置查詢</a>核對（<a href="https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html" target="_blank" rel="noopener noreferrer">使用條款</a>）。本站自行計算代表點，未重刊政府原始邊界或地理檔案。底圖由 OpenStreetMap 提供，授權連結見地圖右下角；照片出處另見各遺產圖說。</p>
    </details></section>`;
  const get=<T extends Element>(s:string)=>root.querySelector<T>(s)!;
  const kindSelect=get<HTMLSelectElement>('.wh-kind'),prefSelect=get<HTMLSelectElement>('.wh-pref'),sort=get<HTMLSelectElement>('.wh-order');
  kindSelect.value=kind;prefSelect.value=pref;sort.value=order;
  const list=get<HTMLUListElement>('.wh-list'),detail=get<HTMLElement>('.wh-selection'),status=get<HTMLElement>('.wh-status');
  const map=L.map(get<HTMLElement>('.wh-map'),{scrollWheelZoom:false,minZoom:4,maxZoom:18});
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  const clusters=L.markerClusterGroup({showCoverageOnHover:false,spiderfyOnMaxZoom:false,zoomToBoundsOnClick:false,animate:false,disableClusteringAtZoom:11,maxClusterRadius:38,
    iconCreateFunction:cluster=>L.divIcon({className:'wh-cluster',html:`<span title="${esc(cluster.getAllChildMarkers().map(marker=>marker.options.title).join('\n'))}">${cluster.getChildCount()}</span>`,iconSize:[38,38]})});
  map.addLayer(clusters);
  const markers=new Map<string,L.Marker>();
  const key=(site:HeritageSite,place:HeritagePlace)=>`${site.id}:${site.places.indexOf(place)}`;
  const national=()=>map.fitBounds([[24,122],[46,149]],{padding:[14,14],animate:false});
  function updateUrl(){
    const url=new URL(location.href);
    for(const [name,value] of Object.entries({site:selected?.id??'',pref:selectedPlace?.code??'',county:pref,place:selected&&selectedPlace&&selected.places.filter(p=>p.code===selectedPlace!.code).length>1?String(selected.places.indexOf(selectedPlace)):'',kind:kind==='all'?'':kind,order:order==='early'?'':order})) {
      if(value)url.searchParams.set(name,value);else url.searchParams.delete(name);
    }
    history.replaceState(history.state,'',url);
  }
  function updateReadProgress(){
    const viewed=countViewedContent('heritage',data.sites.map(site=>site.id));
    get<HTMLElement>('.wh-read-progress').textContent=`已看 ${viewed} / ${data.sites.length} 項`;
    const nextButton=get<HTMLButtonElement>('.wh-next-unread');nextButton.disabled=viewed>=data.sites.length;
    nextButton.textContent=viewed>=data.sites.length?`已看完 ${data.sites.length} 項`:'下一項未看';
  }
  function paintSelection(){
    list.querySelectorAll<HTMLElement>('.wh-list-item').forEach(row=>{
      const button=row.querySelector<HTMLButtonElement>('.wh-site-select');if(!button)return;
      const viewed=isContentViewed('heritage',button.dataset.site||'');
      row.classList.toggle('is-read',viewed);button.classList.toggle('is-read',viewed);
      const badge=button.querySelector<HTMLElement>('.wh-visit-status');if(badge)badge.textContent=viewed?'已看':'未看';
    });
    list.querySelectorAll<HTMLButtonElement>('[data-site]').forEach(button=>{
      const active=button.dataset.site===selected?.id && (!button.dataset.place || button.dataset.place===String(selected?.places.indexOf(selectedPlace!)));
      button.setAttribute('aria-pressed',String(active));
    });
    for(const [id,marker] of markers){
      const active=!!selected&&!!selectedPlace&&id===key(selected,selectedPlace);
      marker.getElement()?.classList.toggle('is-selected',active);marker.setZIndexOffset(active?1000:0);
    }
    updateReadProgress();
  }
  function choose(site:HeritageSite,place:HeritagePlace,focus:boolean){
    const frame=get<HTMLElement>('.wh-map-frame');
    const wasFullscreen=focus&&frame.classList.contains('is-fullscreen');
    if(wasFullscreen)get<HTMLButtonElement>('.wh-fullscreen').click();
    selected=site;selectedPlace=place;
    markContentViewed('heritage',site.id);
    detail.replaceChildren(createHeritageDetails(site,place.code));
    detail.prepend(Object.assign(document.createElement('p'),{className:'wh-selected-place',textContent:`目前定位：${PREFECTURES.find(p=>p.code===place.code)!.zh} · ${place.label}`}));
    // Fixed close view guarantees the named county component, not the property's first point.
    map.setView([place.lat,place.lon],11,{animate:false});
    paintSelection();updateUrl();
    if(focus){
      const heading=detail.querySelector<HTMLElement>('.wh-detail-title')!,doc=root.ownerDocument;
      const reveal=()=>{if(root.contains(heading)){heading.focus({preventScroll:true});(wasFullscreen?detail:heading).scrollIntoView?.({block:wasFullscreen?'start':'nearest'});}};
      // Native fullscreen exits asynchronously; do not scroll to a still-hidden topic.
      if(doc.fullscreenElement===frame){
        const exited=()=>{if(doc.fullscreenElement===frame)return;doc.removeEventListener('fullscreenchange',exited);reveal();};
        doc.addEventListener('fullscreenchange',exited);
      }else reveal();
    }
  }
  clusters.on('clusterclick',event=>{
    const children=new Set((event.layer as L.MarkerCluster).getAllChildMarkers());
    const content=document.createElement('section');content.className='wh-cluster-choices';content.setAttribute('aria-label','選取聚合地點');
    const heading=document.createElement('p');heading.textContent=`此處有 ${children.size} 個地點，選取名稱以定位標記：`;content.append(heading);
    // Only expose this real cluster's members; selection reveals the existing native pin.
    for(const site of data.sites)for(const place of site.places){
      const marker=markers.get(key(site,place));if(!marker||!children.has(marker))continue;
      const button=document.createElement('button');button.type='button';button.className='wh-place-select wh-cluster-choice';
      button.dataset.site=site.id;button.dataset.place=String(site.places.indexOf(place));
      button.textContent=marker.options.title!;
      button.addEventListener('click',()=>{map.closePopup();choose(site,place,true);});content.append(button);
    }
    L.popup({minWidth:160,maxWidth:Math.min(320,get<HTMLElement>('.wh-map').clientWidth-64),maxHeight:240}).setLatLng(event.layer.getLatLng()).setContent(content).openOn(map);
    content.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});
  });
  function render(fit=true){
    const sites=filterHeritageSites(data,kind,pref,order);
    map.closePopup();
    clusters.clearLayers();markers.clear();list.replaceChildren();
    const points:HeritagePlace[]=[];
    for(const site of sites){
      const row=document.createElement('li');row.className='wh-list-item';
      const button=document.createElement('button');button.type='button';button.className='wh-site-select';button.dataset.site=site.id;
      button.innerHTML=`<span class="wh-site-label">${esc(site.zh)} · ${esc(heritageKindLabel(site.kind))} · 列入年份：${site.year}</span><span class="wh-visit-status">${isContentViewed('heritage',site.id)?'已看':'未看'}</span>`;
      const places=site.places.filter(place=>!pref||place.code===pref);
      button.addEventListener('click',()=>choose(site,places.find(place=>place===selectedPlace)??places[0],true));row.append(button);
      const localList=document.createElement('ul');localList.className='wh-local-list';
      for(const place of places){
        points.push(place);
        const local=document.createElement('li'),pick=document.createElement('button');pick.type='button';pick.dataset.site=site.id;pick.dataset.place=String(site.places.indexOf(place));pick.className='wh-place-select';
        pick.textContent=`${PREFECTURES.find(p=>p.code===place.code)!.zh} · ${place.label}`;
        pick.addEventListener('click',()=>choose(site,place,true));local.append(pick);localList.append(local);
        const marker=L.marker([place.lat,place.lon],{keyboard:true,title:`${site.zh} · ${pick.textContent}`,alt:`${site.zh} · ${pick.textContent}`,
          icon:L.divIcon({className:`wh-marker wh-${site.kind}`,html:`<span aria-hidden="true">${site.kind==='natural'?'自':'文'}</span>`,iconSize:[30,30],iconAnchor:[15,15]})});
        marker.on('click',()=>choose(site,place,true));
        marker.on('keydown',event=>{
          const original=(event as L.LeafletKeyboardEvent).originalEvent;
          if(original.key==='Enter'||original.key===' '){
            L.DomEvent.stop(original);choose(site,place,true);
          }
        });
        markers.set(key(site,place),marker);clusters.addLayer(marker);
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
  get<HTMLButtonElement>('.wh-next-unread').addEventListener('click',()=>{
    const visible=filterHeritageSites(data,kind,pref,order);
    let site=visible.find(item=>!isContentViewed('heritage',item.id));
    if(!site){site=data.sites.find(item=>!isContentViewed('heritage',item.id));if(!site)return;kind='all';pref='';kindSelect.value=kind;prefSelect.value=pref;render(false);}
    const place=site.places.find(item=>!pref||item.code===pref)??site.places[0];if(!place)return;
    choose(site,place,true);
  });
  render();if(selected&&selectedPlace)choose(selected,selectedPlace,false);
  const frame=get<HTMLElement>('.wh-map-frame');
  const stopFullscreen=bindAtlasFullscreen(frame,get<HTMLButtonElement>('.wh-fullscreen'),()=>{
    map.invalidateSize({pan:true});
    if(frame.classList.contains('is-fullscreen'))map.scrollWheelZoom.enable();else map.scrollWheelZoom.disable();
  },()=>map.closePopup());
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;
  resize?.observe(get('.wh-map'));const onMemoryChange=()=>paintSelection();window.addEventListener('atlas-memory-change',onMemoryChange);mounted.set(root,()=>{stopFullscreen();resize?.disconnect();window.removeEventListener('atlas-memory-change',onMemoryChange);map.remove();});
}
