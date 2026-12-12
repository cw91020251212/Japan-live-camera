import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import {CASTLE_RELATION_LABELS, type CastleRecord} from './castle-data';
import {escapeHtml as esc} from './ui';
import './castle-map.css';

const mounted=new WeakMap<HTMLElement,()=>void>();
const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase('ja').trim();
const castleIcon=`<svg viewBox="0 0 40 44" aria-hidden="true" focusable="false"><path class="cm-castle-shadow" d="M5 41h30"/><path class="cm-castle-shape" d="M8 39V20l6-5v5l6-5v5l6-5v5l6 5v19H8Z"/><path class="cm-castle-roof" d="m6 20 4-8h4l3-5 3 5h4l3-5 3 5h4l4 8-8-3-5 3-5-3-5 3-5-3-5 3Z"/><path class="cm-castle-detail" d="M15 26h4v5h-4zm8 0h4v5h-4zm-7 13V33h8v6"/></svg>`;

function popupMarkup(castle:CastleRecord):string{
  const [lat,lon]=castle.coordinates;
  const history=castle.history.slice(0,2).map(item=>`<li>${esc(item)}</li>`).join('');
  const figures=castle.figures.map(person=>`<li><span class="castle-relation castle-relation-${esc(person.kind)}">${esc(CASTLE_RELATION_LABELS[person.kind])}</span> ${esc(person.name)}</li>`).join('');
  return `<article class="castle-map-popup"><img src="${esc(castle.photo.src)}" alt="${esc(castle.photo.alt)}" width="320" height="190" loading="lazy"><p class="cm-popup-kicker">${esc(castle.prefecture)}・${esc(castle.city)} · ${esc(castle.type)}</p><h3>${esc(castle.name)}</h3><p class="cm-popup-status">${esc(castle.status)}</p><p>${esc(castle.introduction)}</p><section><h4>歷史摘要</h4><ul>${history}</ul></section><section><h4>相關人物</h4><ul class="cm-popup-figures">${figures}</ul></section><button type="button" class="castle-map-open-card" data-castle="${esc(castle.id)}">查看完整沿革與人物資料</button><a class="cm-popup-external" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${lat},${lon}`)}" target="_blank" rel="noopener noreferrer">在外部地圖開啟位置</a></article>`;
}

export function mountCastleMap(host:HTMLElement,castles:readonly CastleRecord[],openCard:(castle:CastleRecord)=>void):()=>void{
  mounted.get(host)?.();
  host.innerHTML=`<section class="castle-map-section" aria-labelledby="castle-map-title">
    <div class="castle-map-heading"><div><p class="castle-map-eyebrow">CASTLES OF JAPAN</p><h2 id="castle-map-title">日本名城互動地圖</h2><p>使用左上角城名選單，或點擊地圖上的城堡圖示查看位置與歷史摘要。</p></div><button type="button" class="castle-map-reset">日本全圖</button></div>
    <div class="castle-map-frame"><div class="castle-map" role="region" aria-label="日本名城互動地圖" aria-describedby="castle-map-help" tabindex="0"></div>
      <div class="castle-picker-slot"><button type="button" class="castle-picker-toggle" aria-haspopup="listbox" aria-expanded="false">選擇城名</button>
        <div class="castle-picker-panel" hidden><label class="castle-picker-search-label"><span>搜尋城名</span><input type="search" class="castle-picker-search" placeholder="例如：姬路城" autocomplete="off" aria-label="搜尋日本名城"></label>
          <div class="castle-picker-options" role="listbox" aria-label="日本名城列表"></div><p class="castle-picker-empty" hidden>沒有符合條件的城名。</p>
        </div>
      </div>
    </div>
    <p class="castle-map-help" id="castle-map-help">縮小可查看日本全圖，放大後顯示城名；聚合數字代表附近城址數量。點圖示查看城址摘要，再點彈窗按鈕跳到完整史料。標記是城郭代表點，不是城址邊界。</p><p class="castle-map-status" role="status" aria-live="polite" aria-atomic="true"></p>
  </section>`;
  const get=<T extends Element>(selector:string)=>host.querySelector<T>(selector)!;
  const mapEl=get<HTMLElement>('.castle-map');
  const toggle=get<HTMLButtonElement>('.castle-picker-toggle'),panel=get<HTMLElement>('.castle-picker-panel'),search=get<HTMLInputElement>('.castle-picker-search'),options=get<HTMLElement>('.castle-picker-options'),empty=get<HTMLElement>('.castle-picker-empty'),status=get<HTMLElement>('.castle-map-status');
  const map=L.map(mapEl,{scrollWheelZoom:false,minZoom:4,maxZoom:18,zoomControl:false,keyboard:true});
  L.control.zoom({position:'topright'}).addTo(map);
  map.attributionControl.setPrefix(false);
  const attribution='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院圖磚（國土地理院）</a>　<a href="https://maps.gsi.go.jp/help/termsofuse.html" target="_blank" rel="noopener noreferrer">利用規約</a>';
  L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{minZoom:4,maxZoom:18,maxNativeZoom:18,attribution}).addTo(map);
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
    const marker=markers.get(castle.id);if(fromList)map.setView([castle.coordinates[0],castle.coordinates[1]],Math.max(11,map.getZoom()),{animate:false});
    marker?.openPopup();
    if(fromList)window.requestAnimationFrame(()=>map.invalidateSize({pan:false}));
  }
  function refreshLabels(){
    if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);
    markerLabelFrame.id=requestAnimationFrame(()=>{
      markerLabelFrame.id=0;const zoom=map.getZoom();
      for(const [id,marker] of markers){const label=marker.getElement()?.querySelector<HTMLElement>('.cm-marker-label');label?.classList.toggle('is-visible',zoom>=7||id===selected?.id);}
    });
  }
  for(const castle of castles){
    const marker=L.marker([castle.coordinates[0],castle.coordinates[1]],{keyboard:true,title:castle.name,alt:`${castle.name}位置`,icon:L.divIcon({className:'castle-map-marker',html:`<span class="cm-marker-icon">${castleIcon}</span><span class="cm-marker-label">${esc(castle.name)}</span>`,iconSize:[42,48],iconAnchor:[21,43]})});
    marker.bindPopup(popupMarkup(castle),{maxWidth:330,minWidth:240,autoPan:true,keepInView:true});
    marker.on('click',()=>setSelected(castle));
    marker.on('popupopen',(event:L.PopupEvent)=>{
      const popup=event.popup.getElement();const button=popup?.querySelector<HTMLButtonElement>('.castle-map-open-card');
      button?.addEventListener('click',()=>{map.closePopup();openCard(castle);},{once:true});
    });
    markers.set(castle.id,marker);clusters.addLayer(marker);
  }
  const bounds=L.latLngBounds(castles.map(castle=>L.latLng(castle.coordinates[0],castle.coordinates[1])));
  const fitJapan=()=>map.fitBounds(bounds,{padding:[38,38],maxZoom:5,animate:false});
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
  get<HTMLButtonElement>('.castle-map-reset').addEventListener('click',()=>{selected=undefined;map.closePopup();toggle.textContent='選擇城名';toggle.setAttribute('aria-label','選擇城名');status.textContent=`日本全圖 · 共 ${castles.length} 座名城`;for(const button of pickerButtons)button.setAttribute('aria-selected','false');for(const marker of markers.values()){marker.getElement()?.classList.remove('is-selected');marker.setZIndexOffset(0);}refreshLabels();fitJapan();});
  fitJapan();refreshLabels();
  const resize=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>map.invalidateSize({pan:false})):undefined;resize?.observe(mapEl);
  const cleanup=()=>{if(markerLabelFrame.id)cancelAnimationFrame(markerLabelFrame.id);resize?.disconnect();document.removeEventListener('pointerdown',outside,true);map.remove();mounted.delete(host);};mounted.set(host,cleanup);return cleanup;
}
