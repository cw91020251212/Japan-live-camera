import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {mountCameraBasemap} from './camera-basemap';
import {bindAtlasFullscreen} from './atlas-fullscreen';
import {atlasMapRefreshMarkup,bindAtlasMapRefresh} from './atlas-map-refresh';
import {bindMapOverlayDismissal} from './map-overlay-dismissal';
import {bindLeafletUserLocationWithHook,isJapanCoordinate} from './user-location';
import {type CastleRecord} from './castle-data';
import CASTLE_LOCATIONS from 'virtual:place-locations/castle';
import {getPlaceLocationFromData, locationCoordinates, googleMapsPlaceUrl, googleMapsStreetViewUrl} from './place-locations-ui';
import {escapeHtml as esc} from './ui';
import {fitJapanOverview} from './japan-map-standards';
import {getCachedMarkerLabel,measureMarkerAndLabel,primeLabelSizes,type LabelSizeCache} from './map-label-measure';
import './castle-map.css';
import './shared-basemap-control.css';

const mounted=new WeakMap<HTMLElement,()=>void>();

export function castlePopupPhotoSrc(src:string,alt:string,base=import.meta.env.BASE_URL):string{
  if(!alt.trim()||src.split('/').includes('..')||/[\\\u0000-\u001f]/.test(src))return '';
  // Pages builds scope photo data to the deployment base before this runs.
  if(src.startsWith(`${base}photos/`))return src;
  return src.startsWith('/photos/')?base+src.slice(1):'';
}

function popupMarkup(castle:CastleRecord,number:string):string{
  const location=getPlaceLocationFromData(`castle:${castle.id}`,castle.name,CASTLE_LOCATIONS);
  const [lat,lon]=locationCoordinates(location,castle.coordinates);
  const mapUrl=location?googleMapsPlaceUrl(location):`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`;
  const streetViewUrl=googleMapsStreetViewUrl(lat,lon);
  const locationLabel=location?.label??'城郭代表位置';
  const photoSrc=castlePopupPhotoSrc(castle.photo.src,castle.photo.alt);
  const photoMarkup=photoSrc?`<img class="cm-popup-thumbnail" src="${esc(photoSrc)}" alt="${esc(castle.photo.alt)}" width="56" height="42" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:'';
  const heading=photoMarkup?`<div class="cm-popup-heading has-thumbnail">${photoMarkup}<h3>${esc(castle.name)}</h3></div>`:`<div class="cm-popup-heading"><h3>${esc(castle.name)}</h3></div>`;
  return `<article class="castle-map-popup"><p class="cm-popup-kicker">#${number} · ${esc(castle.prefecture)}・${esc(castle.city)}</p>${heading}<p class="cm-popup-status">${esc(castle.status)} · ${esc(castle.type)}</p><p class="cm-popup-introduction">${esc(castle.introduction)}</p><p class="cm-popup-location">${esc(locationLabel)}${location?.address?` · ${esc(location.address)}`:` · ${lat.toFixed(5)}, ${lon.toFixed(5)}`}</p><div class="cm-popup-actions"><button type="button" class="castle-map-open-card" data-castle="${esc(castle.id)}">查看完整沿革與人物資料</button><a class="cm-popup-external" href="${esc(mapUrl)}" target="_blank" rel="noopener noreferrer">在 Google 地圖開啟位置</a><a class="cm-popup-external cm-popup-street-view" href="${esc(streetViewUrl)}" target="_blank" rel="noopener noreferrer">附近 360° 街景 ↗</a></div></article>`;
}

export function mountCastleMap(host:HTMLElement,castles:readonly CastleRecord[],openCard:(castle:CastleRecord,returnToMap:()=>void)=>void,registerReturnToMap?:(castle:CastleRecord,returnToMap:()=>void)=>void):()=>void{
  mounted.get(host)?.();
  host.innerHTML=`<section class="castle-map-section" aria-labelledby="castle-map-title">
    <div class="castle-map-heading"><div><p class="castle-map-eyebrow">CASTLES OF JAPAN</p><h2 id="castle-map-title">日本名城互動地圖</h2></div></div>
    <div class="castle-map-frame"><div class="castle-basemap-host"><div class="atlas-basemap-control atlas-basemap-control--icon castle-basemap-control"><label><select class="atlas-basemap-icon-select" aria-label="選擇名城地圖底圖"><option value="prefectures">都道府縣色塊</option><option value="streets">道路地圖</option><option value="minimal">OpenFreeMap Positron（道路／地名）</option></select></label></div></div>${atlasMapRefreshMarkup()}<button type="button" class="atlas-user-location castle-user-location" aria-label="定位我目前位置" title="定位我目前位置"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button><div class="castle-map" id="castle-interactive-map" role="region" aria-label="日本名城互動地圖" tabindex="0"></div>
      <div class="castle-map-scroll-rail castle-map-scroll-rail-left atlas-map-scroll-rail" aria-hidden="true"></div><div class="castle-map-scroll-rail castle-map-scroll-rail-right atlas-map-scroll-rail" aria-hidden="true"></div>
      <div class="castle-picker-slot"><button type="button" class="castle-picker-toggle" aria-label="選擇城名" title="選擇城名" aria-haspopup="listbox" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#111" stroke="none" d="M9 2c-1.4 1.8-2.8 1.1-3.1-.8C5.4 3.5 6.9 5.4 9 5.4h6c2.1 0 3.6-1.9 3.1-4.2-.3 1.9-1.7 2.6-3.1.8zM6.5 6.1h11l-1.4 2H7.9zM8.2 8.1h7.6v3.2H8.2zM5.2 11.2h13.6l-1.7 2.2H6.9zM7 13.1h10v3.4H7zM1.5 15.4h21l-2.5 2.2H4zM4.2 17.2h15.6v3H4.2zM4.8 19.6h14.4L23.5 23H.5z"/><path fill="#fffef4" stroke="none" d="M8.9 8.7h1.1v1.2H8.9zm2.5 0h1.1v1.2h-1.1zm2.5 0H15v1.2h-1.1zM11 11.1h2l-1 1.1zM8 13.8h1.2v1.2H8zm2.4 0h1.2v1.2h-1.2zm4.4 0H16v1.2h-1.2zM5.8 17.9H7v1.2H5.8zm3 0H10v1.2H8.8zm4.4 0h1.2v1.2h-1.2zm3 0h1.2v1.2h-1.2z"/></svg></button>
        <div class="castle-picker-panel" hidden><div class="castle-picker-options" role="listbox" aria-label="日本名城列表"></div>
        </div>
      </div>
      <button type="button" class="castle-map-expand" data-icon-only aria-label="全螢幕" aria-controls="castle-interactive-map" aria-pressed="false"><svg class="castle-expand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 9 3 3m0 5V3h5M15 9l6-6m-5 0h5v5M9 15l-6 6m0-5v5h5M15 15l6 6m-5 0h5v-5"/></svg><svg class="castle-collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3 3 6 6m-5 0h5V4M21 3l-6 6m0-5v5h5M3 21l6-6m-5 0v5h5M21 21l-6-6m0 5v-5h5"/></svg></button>
    </div>
    <p class="castle-map-credit atlas-map-note">底圖界線依國土交通省 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2019.html" target="_blank" rel="noopener noreferrer">國土數值資訊・行政區域資料（2019）</a> 簡化製作。</p><p class="castle-map-status" role="status" aria-live="polite" aria-atomic="true"></p>
  </section>`;
  const get=<T extends Element>(selector:string)=>host.querySelector<T>(selector)!;
  const unbindMapOverlayDismissal=bindMapOverlayDismissal(host);
  const mapEl=get<HTMLElement>('.castle-map');
  const userLocationButton=get<HTMLButtonElement>('.castle-user-location'),refreshButton=get<HTMLButtonElement>('.atlas-map-refresh');
  const unbindMapRefresh=bindAtlasMapRefresh(refreshButton);
  const pickerSlot=get<HTMLElement>('.castle-picker-slot');
  const toggle=get<HTMLButtonElement>('.castle-picker-toggle'),panel=get<HTMLElement>('.castle-picker-panel'),options=get<HTMLElement>('.castle-picker-options'),status=get<HTMLElement>('.castle-map-status');
  const basemapSelect=get<HTMLSelectElement>('.castle-basemap-control select');
  const map=L.map(mapEl,{scrollWheelZoom:true,minZoom:3,maxZoom:18,zoomControl:false,keyboard:true,zoomSnap:0.25,zoomDelta:1}).setView([36,138],3);
  L.control.zoom({position:'topleft'}).addTo(map);
  map.attributionControl.setPrefix(false);
  const basemap=mountCameraBasemap(map,undefined,false);
  L.DomEvent.disableClickPropagation(get<HTMLElement>('.castle-basemap-control'));L.DomEvent.disableScrollPropagation(get<HTMLElement>('.castle-basemap-control'));
  const onBasemapChange=()=>basemap.setMapStyle(basemapSelect.value as 'streets'|'minimal'|'prefectures');
  basemapSelect.addEventListener('change',onBasemapChange);
  const markerLayer=L.layerGroup().addTo(map);
  const markers=new Map<string,L.Marker>();
  const numbers=new Map(castles.map((castle,index)=>[castle.id,String(index+1).padStart(2,'0')]));
  let selected:CastleRecord|undefined,pendingReturnCastle:CastleRecord|undefined,returnRestoreTimer=0;
  const restoreCastleAfterLayout=(castle:CastleRecord)=>{
    if(selected!==castle||!mapEl.isConnected||!mapEl.clientWidth||!mapEl.clientHeight)return false;
    const coordinates=locationCoordinates(getPlaceLocationFromData(`castle:${castle.id}`,castle.name,CASTLE_LOCATIONS),castle.coordinates);
    map.invalidateSize({pan:false});map.setView([coordinates[0],coordinates[1]],Math.max(11,map.getZoom()),{animate:false});return true;
  };
  const recenterSelectedCastle=()=>{
    if(!selected)return;
    const coordinates=locationCoordinates(getPlaceLocationFromData(`castle:${selected.id}`,selected.name,CASTLE_LOCATIONS),selected.coordinates);
    map.closePopup();map.setView([coordinates[0],coordinates[1]],map.getZoom(),{animate:false});
  };
  const onPopupCloseButton=(event:MouseEvent)=>{const target=event.target;if(!(target instanceof Element)||!target.closest('.leaflet-popup-close-button'))return;event.preventDefault();event.stopPropagation();map.closePopup();window.requestAnimationFrame(recenterSelectedCastle);};
  host.addEventListener('click',onPopupCloseButton,true);
  const onPopupDetailClick=(event:MouseEvent)=>{
    const target=event.target;
    if(!(target instanceof Element))return;
    const button=target.closest<HTMLButtonElement>('.castle-map-open-card');
    if(!button||!host.contains(button))return;
    const castle=castles.find(item=>item.id===button.dataset.castle);
    if(!castle)return;
    map.closePopup();
    const frame=get<HTMLElement>('.castle-map-frame'),doc=host.ownerDocument;
    const wasFullscreen=frame.classList.contains('is-fullscreen');
    if(wasFullscreen)get<HTMLButtonElement>('.castle-map-expand').click();
    const reveal=()=>openCard(castle,()=>showOnMap(castle,true));
    // Native fullscreen exits asynchronously; reveal the page card only once it is visible.
    if(wasFullscreen&&doc.fullscreenElement===frame){
      const exited=()=>{if(doc.fullscreenElement===frame)return;doc.removeEventListener('fullscreenchange',exited);reveal();};
      doc.addEventListener('fullscreenchange',exited);
    }else reveal();
  };
  host.addEventListener('click',onPopupDetailClick,true);
  const markerLabelFrame={id:0};

  const pickerFragment=document.createDocumentFragment();
  const pickerButtonById=new Map<string,HTMLButtonElement>();
  const pickerButtons=castles.map(castle=>{
    const button=document.createElement('button');button.type='button';button.className='castle-picker-option';button.dataset.castleId=castle.id;button.setAttribute('role','option');button.setAttribute('aria-selected','false');button.textContent=`#${numbers.get(castle.id)} · ${castle.name} · ${castle.prefecture}`;pickerFragment.append(button);pickerButtonById.set(castle.id,button);return button;
  });
  options.append(pickerFragment);
  let activeMarker:L.Marker|undefined,activePickerButton:HTMLButtonElement|undefined;
  let labelSizeCache:LabelSizeCache=new WeakMap();
  const onReadingChange=()=>{labelSizeCache=new WeakMap();refreshLabels();};
  window.addEventListener('atlas-reading-change',onReadingChange);
  function closePicker(restore=false){panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(restore)toggle.focus({preventScroll:true});}
  function setSelected(castle:CastleRecord){
    selected=castle;toggle.setAttribute('aria-label',`選擇城名，目前為${castle.name}`);toggle.title=`選擇城名：${castle.name}`;status.textContent=`已選擇：#${numbers.get(castle.id)} · ${castle.name} · ${castle.prefecture}・${castle.city}`;
    const nextButton=pickerButtonById.get(castle.id);
    if(activePickerButton&&activePickerButton!==nextButton)activePickerButton.setAttribute('aria-selected','false');
    activePickerButton=nextButton;
    if(nextButton)nextButton.setAttribute('aria-selected','true');
    const nextMarker=markers.get(castle.id);
    if(activeMarker&&activeMarker!==nextMarker){activeMarker.getElement()?.classList.remove('is-selected');activeMarker.setZIndexOffset(0);}
    activeMarker=nextMarker;
    if(nextMarker){nextMarker.getElement()?.classList.add('is-selected');nextMarker.setZIndexOffset(1000);}
    refreshLabels();
  }
  function showOnMap(castle:CastleRecord,focusMap=false){
    setSelected(castle);closePicker();
    const marker=markers.get(castle.id),coordinates=locationCoordinates(getPlaceLocationFromData(`castle:${castle.id}`,castle.name,CASTLE_LOCATIONS),castle.coordinates);
    map.closePopup();
    if(focusMap){
      pendingReturnCastle=castle;if(returnRestoreTimer)window.clearTimeout(returnRestoreTimer);
      mapEl.scrollIntoView?.({block:'center'});mapEl.focus({preventScroll:true});
      // The detail view hides the map at zero size. Let that layout and its
      // ResizeObserver update settle before restoring Leaflet's center.
      window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>restoreCastleAfterLayout(castle)));
      returnRestoreTimer=window.setTimeout(()=>{returnRestoreTimer=0;if(pendingReturnCastle===castle){restoreCastleAfterLayout(castle);pendingReturnCastle=undefined;}},180);
      return;
    }
    pendingReturnCastle=undefined;if(returnRestoreTimer){window.clearTimeout(returnRestoreTimer);returnRestoreTimer=0;}
    map.setView([coordinates[0],coordinates[1]],Math.max(11,map.getZoom()),{animate:false});marker?.openPopup();
    window.requestAnimationFrame(()=>{
      map.invalidateSize({pan:false});
      // setView during the marker click can override the first popup auto-pan.
      // Once the map has settled, keep the entire summary and its close target visible.
      if(marker?.isPopupOpen())marker.getPopup()?.update();
    });
  }
  function choose(castle:CastleRecord,fromList:boolean){
    if(fromList){setSelected(castle);closePicker(true);showOnMap(castle);}
    else showOnMap(castle);
  }
  let activeLabels:HTMLElement[]=[];
  function refreshLabels(){
    if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);
    markerLabelFrame.id=requestAnimationFrame(()=>{
      markerLabelFrame.id=0;
      const zoom=map.getZoom();
      const positions=['cm-label-left','cm-label-above','cm-label-below'] as const;
      const showAll=zoom>=6,selectedId=selected?.id;
      if(!showAll&&!selectedId){
        for(const label of activeLabels)label.classList.remove('is-visible',...positions);
        activeLabels=[];
        return;
      }
      const mapRect=mapEl.getBoundingClientRect();
      const center=map.getSize().divideBy(2);
      const viewBounds=showAll&&typeof map.getBounds==='function'?map.getBounds().pad(0.15):null;
      const visibleEntries=Array.from(markers,([id,marker])=>{
        const isSelected=id===selectedId;
        if(!showAll&&!isSelected)return null;
        if(!isSelected&&viewBounds&&!viewBounds.contains(marker.getLatLng()))return null;
        const element=marker.getElement();
        const label=element?getCachedMarkerLabel(element,'.cm-marker-label'):null;
        if(!element||!label)return null;
        return {id,isSelected,marker,element,label};
      }).filter((entry):entry is NonNullable<typeof entry>=>Boolean(entry));
      primeLabelSizes(visibleEntries.map(entry=>entry.label),labelSizeCache);
      const visible=visibleEntries.map(({id,isSelected,marker,element,label})=>{
        const measured=measureMarkerAndLabel(map,mapRect,element,label,labelSizeCache,32,34,16,16);
        const dist=map.latLngToContainerPoint(marker.getLatLng()).distanceTo(center);
        return {id,isSelected,label,pinRect:measured.pin,width:measured.label.right-measured.label.left,height:measured.label.bottom-measured.label.top,dist};
      }).sort((a,b)=>Number(b.isSelected)-Number(a.isSelected)||a.dist-b.dist);
      const placed:Array<{left:number;right:number;top:number;bottom:number}>=[];
      const chosen:Array<{label:HTMLElement;position:''|(typeof positions)[number]}>=[];
      const candidateRect=(pin:{left:number;right:number;top:number;bottom:number},w:number,h:number,pos:''|(typeof positions)[number])=>{
        if(pos==='cm-label-left')return {left:pin.right-34-w,right:pin.right-34,top:pin.top+1,bottom:pin.top+1+h};
        if(pos==='cm-label-above'){const cx=(pin.left+pin.right)/2;return {left:cx-w/2,right:cx+w/2,top:pin.bottom-34-h,bottom:pin.bottom-34};}
        if(pos==='cm-label-below'){const cx=(pin.left+pin.right)/2;return {left:cx-w/2,right:cx+w/2,top:pin.top+34,bottom:pin.top+34+h};}
        return {left:pin.left+34,right:pin.left+34+w,top:pin.top+1,bottom:pin.top+1+h};
      };
      for(const {isSelected,label,pinRect,width,height} of visible){
        let picked:''|(typeof positions)[number]|null=null;
        for(const position of ['',...positions] as const){
          const rect=candidateRect(pinRect,width,height,position);
          const inMap=mapRect.width===0||mapRect.height===0
            ||(rect.left>=mapRect.left+2&&rect.right<=mapRect.right-2&&rect.top>=mapRect.top+2&&rect.bottom<=mapRect.bottom-2);
          const noOverlap=width===0||height===0||placed.every(other=>rect.right+4<=other.left||rect.left-4>=other.right||rect.bottom+4<=other.top||rect.top-4>=other.bottom);
          if(inMap&&noOverlap){
            if(width&&height)placed.push({left:rect.left-4,right:rect.right+4,top:rect.top-4,bottom:rect.bottom+4});
            picked=position;break;
          }
        }
        if(picked!==null)chosen.push({label,position:picked});
        else if(isSelected)chosen.push({label,position:''});
      }
      for(const label of activeLabels)label.classList.remove('is-visible',...positions);
      const nextActive:HTMLElement[]=[];
      for(const {label,position} of chosen){
        label.classList.add('is-visible');
        if(position)label.classList.add(position);
        nextActive.push(label);
      }
      activeLabels=nextActive;
    });
  }
  for(const castle of castles){
    const coordinates=locationCoordinates(getPlaceLocationFromData(`castle:${castle.id}`,castle.name,CASTLE_LOCATIONS),castle.coordinates);
    const number=numbers.get(castle.id)!;
    const marker=L.marker([coordinates[0],coordinates[1]],{keyboard:true,title:`#${number} · ${castle.name}`,alt:`#${number} · ${castle.name}位置`,icon:L.divIcon({className:'castle-map-marker',html:`<span class="cm-marker-dot" aria-hidden="true"><span>${number}</span></span><span class="cm-marker-label">${esc(castle.name)}</span>`,iconSize:[32,34],iconAnchor:[16,16]})});
    let popupBuilt=false;
    marker.bindPopup('',{maxWidth:330,minWidth:240,autoPan:true,keepInView:true,autoPanPaddingTopLeft:[8,64],autoPanPaddingBottomRight:[56,8]});
    marker.on('popupopen',()=>{
      if(popupBuilt)return;
      popupBuilt=true;
      marker.setPopupContent(popupMarkup(castle,number));
    });
    marker.on('click',()=>showOnMap(castle));
    registerReturnToMap?.(castle,()=>showOnMap(castle,true));
    markers.set(castle.id,marker);markerLayer.addLayer(marker);
  }
  const fitJapan=()=>fitJapanOverview(map);
  toggle.addEventListener('click',event=>{event.stopPropagation();const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));});
  panel.addEventListener('click',event=>{
    event.stopPropagation();const button=(event.target as Element).closest<HTMLButtonElement>('[data-castle-id]');if(!button)return;
    const castle=castles.find(item=>item.id===button.dataset.castleId);if(castle)choose(castle,true);
  });
  panel.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closePicker(true);return;}if(event.key==='ArrowDown'||event.key==='ArrowUp'){const visible=pickerButtons.filter(button=>!button.hidden);const current=visible.indexOf(event.target as HTMLButtonElement);if(current>=0){event.preventDefault();visible[Math.max(0,Math.min(visible.length-1,current+(event.key==='ArrowDown'?1:-1)))].focus();}}});
  const outside=(event:PointerEvent)=>{if(!event.composedPath().includes(pickerSlot))closePicker();};document.addEventListener('pointerdown',outside,true);
  L.DomEvent.disableClickPropagation(pickerSlot);L.DomEvent.disableScrollPropagation(panel);
  map.on('click',recenterSelectedCastle);map.on('zoomend moveend',refreshLabels);
  const unbindFullscreen=bindAtlasFullscreen(get<HTMLElement>('.castle-map-frame'),get<HTMLButtonElement>('.castle-map-expand'),()=>map.invalidateSize({pan:false}),()=>closePicker());
  const unbindUserLocation=bindLeafletUserLocationWithHook(userLocationButton,map,position=>{
    if(!isJapanCoordinate(position))basemap.setMapStyle('streets');
  });
  fitJapan();refreshLabels();
  let observedInitialResize=false;
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{
    if(!observedInitialResize){observedInitialResize=true;return;}
    const pending=pendingReturnCastle;
    if(pending&&selected===pending&&restoreCastleAfterLayout(pending)){
      pendingReturnCastle=undefined;if(returnRestoreTimer){window.clearTimeout(returnRestoreTimer);returnRestoreTimer=0;}
    }else map.invalidateSize({pan:false});
  }):undefined;resize?.observe(mapEl);
  const cleanup=()=>{window.removeEventListener('atlas-reading-change',onReadingChange);if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);if(returnRestoreTimer)window.clearTimeout(returnRestoreTimer);resize?.disconnect();unbindMapOverlayDismissal();unbindUserLocation();unbindFullscreen();unbindMapRefresh();host.removeEventListener('click',onPopupDetailClick,true);host.removeEventListener('click',onPopupCloseButton,true);document.removeEventListener('pointerdown',outside,true);basemapSelect.removeEventListener('change',onBasemapChange);basemap.destroy();map.remove();mounted.delete(host);};mounted.set(host,cleanup);return cleanup;
}
