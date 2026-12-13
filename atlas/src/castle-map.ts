import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import {mountCameraBasemap} from './camera-basemap';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {CASTLE_RELATION_LABELS, type CastleRecord} from './castle-data';
import {getPlaceLocation, locationCoordinates, googleMapsPlaceUrl} from './place-locations';
import {escapeHtml as esc} from './ui';
import './castle-map.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase('ja').trim();

function popupMarkup(castle:CastleRecord):string{
  const location=getPlaceLocation(`castle:${castle.id}`,castle.name);
  const [lat,lon]=locationCoordinates(location,castle.coordinates);
  const mapUrl=location?googleMapsPlaceUrl(location):`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`;
  const locationLabel=location?.label??'城郭既有地圖標記';
  const history=castle.history.slice(0,2).map(item=>`<li>${esc(item)}</li>`).join('');
  const figures=castle.figures.map(person=>`<li><span class="castle-relation castle-relation-${esc(person.kind)}">${esc(CASTLE_RELATION_LABELS[person.kind])}</span> ${esc(person.name)}</li>`).join('');
  return `<article class="castle-map-popup"><img src="${esc(castle.photo.src)}" alt="${esc(castle.photo.alt)}" width="320" height="190" loading="lazy"><p class="cm-popup-kicker">${esc(castle.prefecture)}・${esc(castle.city)} · ${esc(castle.type)}</p><h3>${esc(castle.name)}</h3><p class="cm-popup-status">${esc(castle.status)}</p><p>${esc(castle.introduction)}</p><p class="cm-popup-location">${esc(locationLabel)}${location?.address?` · ${esc(location.address)}`:` · ${lat.toFixed(5)}, ${lon.toFixed(5)}`}</p><section><h4>歷史摘要</h4><ul>${history}</ul></section><section><h4>相關人物</h4><ul class="cm-popup-figures">${figures}</ul></section><button type="button" class="castle-map-open-card" data-castle="${esc(castle.id)}">查看完整沿革與人物資料</button><a class="cm-popup-external" href="${esc(mapUrl)}" target="_blank" rel="noopener noreferrer">在 Google 地圖開啟位置</a>${location?`<p class="cm-popup-source">來源：${location.sources.map(source=>`<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.label)}</a>`).join(' · ')}</p>`:''}</article>`;
}

export function mountCastleMap(host:HTMLElement,castles:readonly CastleRecord[],openCard:(castle:CastleRecord)=>void):()=>void{
  mounted.get(host)?.();
  host.innerHTML=`<section class="castle-map-section" aria-labelledby="castle-map-title">
    <div class="castle-map-heading"><div><p class="castle-map-eyebrow">CASTLES OF JAPAN</p><h2 id="castle-map-title">日本名城互動地圖</h2><p>點擊圓點看城址；用城名選單定位。</p></div><button type="button" class="castle-map-reset">名城全圖</button></div>
    <div class="castle-map-frame"><div class="castle-map" id="castle-interactive-map" role="region" aria-label="日本名城互動地圖" tabindex="0"></div>
      <div class="castle-picker-slot"><button type="button" class="castle-picker-toggle" aria-haspopup="listbox" aria-expanded="false">選擇城名</button>
        <div class="castle-picker-panel" hidden><label class="castle-picker-search-label"><span>搜尋城名</span><input type="search" class="castle-picker-search" placeholder="例如：姬路城" autocomplete="off" aria-label="搜尋日本名城"></label>
          <div class="castle-picker-options" role="listbox" aria-label="日本名城列表"></div><p class="castle-picker-empty" hidden>沒有符合條件的城名。</p>
        </div>
      </div>
      <button type="button" class="castle-map-expand" data-icon-only aria-label="全螢幕" aria-controls="castle-interactive-map" aria-pressed="false"><svg class="castle-expand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="castle-collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0v5h5M21 21l-6-6m0 5v-5h5"/></svg></button>
    </div>
    <p class="castle-map-credit">底圖界線依國土交通省 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer">國土數值資訊・行政區域資料（2019）</a> 簡化製作。</p><p class="castle-map-status" role="status" aria-live="polite" aria-atomic="true"></p>
  </section>`;
  const get=<T extends Element>(selector:string)=>host.querySelector<T>(selector)!;
  const mapEl=get<HTMLElement>('.castle-map');
  const toggle=get<HTMLButtonElement>('.castle-picker-toggle'),panel=get<HTMLElement>('.castle-picker-panel'),search=get<HTMLInputElement>('.castle-picker-search'),options=get<HTMLElement>('.castle-picker-options'),empty=get<HTMLElement>('.castle-picker-empty'),status=get<HTMLElement>('.castle-map-status');
  const map=L.map(mapEl,{scrollWheelZoom:false,minZoom:3,maxZoom:18,zoomControl:false,keyboard:true}).setView([36,138],3);
  L.control.zoom({position:'topright'}).addTo(map);
  map.attributionControl.setPrefix(false);
  const basemap=mountCameraBasemap(map,undefined,false);
  const clusters=L.markerClusterGroup({showCoverageOnHover:false,spiderfyOnMaxZoom:true,zoomToBoundsOnClick:true,animate:false,disableClusteringAtZoom:7,maxClusterRadius:34,iconCreateFunction:cluster=>L.divIcon({className:'castle-map-cluster',html:`<span>${cluster.getChildCount()}</span>`,iconSize:[42,42]})});
  map.addLayer(clusters);
  const markers=new Map<string,L.Marker>();
  let selected:CastleRecord|undefined;
  const markerLabelFrame={id:0};

  const pickerButtons=castles.map(castle=>{
    const button=document.createElement('button');button.type='button';button.className='castle-picker-option';button.dataset.castleId=castle.id;button.dataset.search=normalize(`${castle.name} ${castle.reading} ${castle.prefecture} ${castle.city}`);button.setAttribute('role','option');button.setAttribute('aria-selected','false');button.textContent=`${castle.name} · ${castle.prefecture}`;options.append(button);return button;
  });
  function closePicker(restore=false){panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(restore)toggle.focus({preventScroll:true});}
  function filterPicker(){const query=normalize(search.value);let count=0;for(const button of pickerButtons){const match=!query||button.dataset.search!.includes(query);button.hidden=!match;if(match)count++;}empty.hidden=count>0;}
  function setSelected(castle:CastleRecord){
    selected=castle;toggle.textContent=castle.name;toggle.setAttribute('aria-label',`選擇城名，目前為${castle.name}`);status.textContent=`已選擇：${castle.name} · ${castle.prefecture}・${castle.city}`;
    for(const button of pickerButtons)button.setAttribute('aria-selected',String(button.dataset.castleId===castle.id));
    for(const [id,marker] of markers){const active=id===castle.id;marker.getElement()?.classList.toggle('is-selected',active);marker.setZIndexOffset(active?1000:0);}
    refreshLabels();
  }
  function choose(castle:CastleRecord,fromList:boolean){
    setSelected(castle);closePicker(true);
    const marker=markers.get(castle.id),coordinates=locationCoordinates(getPlaceLocation(`castle:${castle.id}`,castle.name),castle.coordinates);if(fromList)map.setView([coordinates[0],coordinates[1]],Math.max(11,map.getZoom()),{animate:false});
    marker?.openPopup();
    if(fromList)window.requestAnimationFrame(()=>map.invalidateSize({pan:false}));
  }
  function refreshLabels(){
    if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);
    markerLabelFrame.id=requestAnimationFrame(()=>{
      markerLabelFrame.id=0;const zoom=map.getZoom(),mapRect=mapEl.getBoundingClientRect();
      const positions=['cm-label-left','cm-label-above','cm-label-below'] as const;
      const entries=Array.from(markers,([id,marker])=>({id,marker,label:marker.getElement()?.querySelector<HTMLElement>('.cm-marker-label')}))
        .filter((entry):entry is typeof entry&{label:HTMLElement}=>Boolean(entry.label))
        .sort((a,b)=>Number(b.id===selected?.id)-Number(a.id===selected?.id)
          ||map.latLngToContainerPoint(a.marker.getLatLng()).distanceTo(map.getSize().divideBy(2))
            -map.latLngToContainerPoint(b.marker.getLatLng()).distanceTo(map.getSize().divideBy(2)));
      const visible=entries.filter(entry=>zoom>=6||entry.id===selected?.id);
      for(const entry of entries){entry.label.classList.remove('is-visible',...positions);}
      const placed:Array<{left:number;right:number;top:number;bottom:number}>=[];
      for(const {id,label} of visible){
        label.classList.add('is-visible');
        let accepted=false;
        for(const position of ['',...positions]){
          label.classList.remove(...positions);
          if(position)label.classList.add(position);
          const rect=label.getBoundingClientRect();
          const inMap=mapRect.width===0||mapRect.height===0
            ||(rect.left>=mapRect.left+2&&rect.right<=mapRect.right-2&&rect.top>=mapRect.top+2&&rect.bottom<=mapRect.bottom-2);
          const noOverlap=rect.width===0||rect.height===0||placed.every(other=>rect.right+4<=other.left||rect.left-4>=other.right||rect.bottom+4<=other.top||rect.top-4>=other.bottom);
          if(inMap&&noOverlap){
            if(rect.width&&rect.height)placed.push({left:rect.left-4,right:rect.right+4,top:rect.top-4,bottom:rect.bottom+4});
            accepted=true;break;
          }
        }
        if(!accepted){
          if(id===selected?.id){label.classList.remove(...positions);}
          else label.classList.remove('is-visible',...positions);
        }
      }
    });
  }
  for(const castle of castles){
    const coordinates=locationCoordinates(getPlaceLocation(`castle:${castle.id}`,castle.name),castle.coordinates);
    const marker=L.marker([coordinates[0],coordinates[1]],{keyboard:true,title:castle.name,alt:`${castle.name}位置`,icon:L.divIcon({className:'castle-map-marker',html:`<span class="cm-marker-dot" aria-hidden="true"></span><span class="cm-marker-label">${esc(castle.name)}</span>`,iconSize:[32,34],iconAnchor:[16,16]})});
    marker.bindPopup(popupMarkup(castle),{maxWidth:330,minWidth:240,autoPan:true,keepInView:true});
    marker.on('click',()=>setSelected(castle));
    marker.on('popupopen',(event:L.PopupEvent)=>{
      const popup=event.popup.getElement();const button=popup?.querySelector<HTMLButtonElement>('.castle-map-open-card');
      button?.addEventListener('click',()=>{map.closePopup();openCard(castle);},{once:true});
    });
    markers.set(castle.id,marker);clusters.addLayer(marker);
  }
  const castleBounds=L.latLngBounds(Array.from(markers.values(),marker=>marker.getLatLng()));
  const fitJapan=()=>map.fitBounds(castleBounds,{padding:[24,24],maxZoom:6,animate:false});
  toggle.addEventListener('click',event=>{event.stopPropagation();const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open){filterPicker();search.focus({preventScroll:true});}});
  panel.addEventListener('click',event=>{
    event.stopPropagation();const button=(event.target as Element).closest<HTMLButtonElement>('[data-castle-id]');if(!button)return;
    const castle=castles.find(item=>item.id===button.dataset.castleId);if(castle){search.value='';filterPicker();choose(castle,true);}
  });
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closePicker(true);return;}if(event.key==='ArrowDown'||event.key==='ArrowUp'){const visible=pickerButtons.filter(button=>!button.hidden);const current=visible.indexOf(event.target as HTMLButtonElement);if(current>=0){event.preventDefault();visible[Math.max(0,Math.min(visible.length-1,current+(event.key==='ArrowDown'?1:-1)))].focus();}}});
  search.addEventListener('input',filterPicker);
  const outside=(event:PointerEvent)=>{if(!event.composedPath().includes(host))closePicker();};document.addEventListener('pointerdown',outside,true);
  L.DomEvent.disableClickPropagation(host.querySelector<HTMLElement>('.castle-picker-slot')!);L.DomEvent.disableScrollPropagation(panel);
  map.on('zoomend moveend',refreshLabels);
  get<HTMLButtonElement>('.castle-map-reset').addEventListener('click',()=>{selected=undefined;map.closePopup();toggle.textContent='選擇城名';toggle.setAttribute('aria-label','選擇城名');status.textContent=`名城全圖 · 共 ${castles.length} 座名城`;for(const button of pickerButtons)button.setAttribute('aria-selected','false');for(const marker of markers.values()){marker.getElement()?.classList.remove('is-selected');marker.setZIndexOffset(0);}refreshLabels();fitJapan();});
  const unbindFullscreen=bindAtlasFullscreen(get<HTMLElement>('.castle-map-frame'),get<HTMLButtonElement>('.castle-map-expand'),()=>map.invalidateSize({pan:false}),()=>closePicker());
  fitJapan();refreshLabels();
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;resize?.observe(mapEl);
  const cleanup=()=>{if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);resize?.disconnect();unbindFullscreen();document.removeEventListener('pointerdown',outside,true);basemap.destroy();map.remove();mounted.delete(host);};mounted.set(host,cleanup);return cleanup;
}
