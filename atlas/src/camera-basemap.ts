import L from 'leaflet';
import type {Feature,FeatureCollection,Geometry,MultiPolygon,Polygon} from 'geojson';
import land from './camera-land.json';
import {PREFECTURES} from './regions';
import './camera-basemap.css';
import {mountOpenFreeMap,type OpenFreeMapBasemap} from './openfreemap-basemap';
import {mountMapLoadStatus, type MapLoadStatusController} from './map-load-status';

export type CameraBasemap = {
  setLargeNames(v:boolean):void;
  setStreetTiles(v:boolean):void;
  setMapStyle(v:'streets'|'minimal'|'prefectures'):void;
  setSelectedDetail(visible:boolean):void;
  setContextGeometry(code:string,feature:Feature<Polygon|MultiPolygon>|null):void;
  refreshLabels():void;
  destroy():void;
};
export type CameraBasemapOptions = {
  streetTiles?:boolean;
  onPrefectureClick?: (code:string)=>void;
};
type LandProperties = {code:string; anchor:[number,number]; clearM:number; color:number};
type Rect = {left:number; top:number; right:number; bottom:number};
const geographyPane = 'cameraGeography';
const namesPane = 'cameraGeographyNames';
const palette = ['#b8d7c1','#f2c5b6','#ead99f','#b9d3ea'];
const tintColor=(color:string,lighten:boolean)=>{const channels=[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));return `#${channels.map(value=>Math.round(value+(lighten?255-value:-value)*.22).toString(16).padStart(2,'0')).join('')}`;};
const gradientId=(index:number)=>`camera-pref-gradient-${index}`;
const gradientFill=(index:number)=>`url(#${gradientId(index)})`;
const gradientDefinitions=()=>palette.map((color,index)=>`<linearGradient id="${gradientId(index)}" x1="0%" y1="100%" x2="100%" y2="0%" color-interpolation="sRGB"><stop offset="0%" stop-color="${tintColor(color,false)}"/><stop offset="100%" stop-color="${tintColor(color,true)}"/></linearGradient>`).join('');
const names = new Map(PREFECTURES.map(p=>[p.code,{short:p.zh.replace(/[縣府]$/u,'').replace(/東京都$/u,'東京'),full:p.zh}]));
const mounted = new WeakMap<L.Map,CameraBasemap>();
const HALO = 4;
const EDGE = 6;
const CAMERA_GAP = 8;
const CELL = 96;

/** Projected metres per CSS pixel: clearM already uses EPSG:3857, NOT ground metres. */
export function cameraMetresPerPixel(zoom:number):number {
  return 40075016.69 / (256 * 2 ** zoom);
}

/** Full padded rectangle must fit in the supplied safe interior circle and viewport. */
export function cameraLabelFits(clearM:number,zoom:number,center:{x:number;y:number},
  size:{x:number;y:number},width:number,height:number):boolean {
  const radius = clearM / cameraMetresPerPixel(zoom);
  if (![clearM,zoom,center.x,center.y,size.x,size.y,width,height,radius].every(Number.isFinite)
    || clearM <= 0 || width <= 0 || height <= 0 || size.x <= 0 || size.y <= 0) return false;
  return Math.hypot(width / 2,height / 2) < radius
    && center.x - width / 2 >= EDGE && center.y - height / 2 >= EDGE
    && center.x + width / 2 <= size.x - EDGE && center.y + height / 2 <= size.y - EDGE;
}
function intersects(a:Rect,b:Rect):boolean {
  return a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;
}
function cells(rect:Rect):string[] {
  const result:string[] = [];
  for(let x=Math.floor(rect.left/CELL);x<=Math.floor(rect.right/CELL);x++)
    for(let y=Math.floor(rect.top/CELL);y<=Math.floor(rect.bottom/CELL);y++)result.push(`${x}:${y}`);
  return result;
}

/** Mount geographic vectors, optionally with street tiles. Never changes the camera position. */
export function mountCameraBasemap(map:L.Map,selectedCode:string|undefined,largeNames:boolean,options:CameraBasemapOptions={}):CameraBasemap {
  mounted.get(map)?.destroy();
  const container = map.getContainer();
  const hadBackground = container.classList.contains('ma-camera-basemap');
  container.classList.add('ma-camera-basemap');
  let mapStyle:'streets'|'minimal'|'prefectures'=options.streetTiles?'streets':'prefectures';
  container.classList.toggle('ma-camera-street-mode',mapStyle!=='prefectures');
  let streetLayer: L.TileLayer | null = mapStyle==='streets' ? L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,updateWhenZooming:false,keepBuffer:1,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map) : null;
  let tileStatus: MapLoadStatusController | null = null;
  const trackStreetTiles = () => {
    if (!streetLayer) return;
    tileStatus ??= mountMapLoadStatus(container, () => streetLayer?.redraw());
    tileStatus.track(streetLayer);
  };
  trackStreetTiles();
  let openFreeMap:OpenFreeMapBasemap|null=null;
  let openingOpenFreeMap=false;
  const ownPanes:HTMLElement[] = [];
  for(const [name,z] of [[geographyPane,250],[namesPane,410]] as const){
    const existing = map.getPane(name);
    const pane = existing ?? map.createPane(name);
    if(!existing)ownPanes.push(pane);
    pane.style.zIndex=String(z);
    pane.style.pointerEvents=name===geographyPane && options.onPrefectureClick ? 'auto' : 'none';
    if(name===geographyPane)pane.setAttribute('aria-hidden','true');
  }
  const renderer = L.svg({pane:geographyPane,padding:.5});
  const selectedShapes:L.Path[] = [];
  const contextShapes=new Map<string,{shape:L.Polygon;original:ReturnType<L.Polygon['getLatLngs']>}>();
  const collection = land as unknown as FeatureCollection<Polygon|MultiPolygon,LandProperties>;
  const styleFor = (feature: Feature<Geometry,LandProperties>|undefined): L.PathOptions => {
    const properties = feature?.properties as LandProperties;
    const selected = properties.code===selectedCode;
    return {className:`ma-camera-land${selected?' is-selected':''}${options.onPrefectureClick?' is-interactive':''}`,interactive:Boolean(options.onPrefectureClick),
      color:selected?'#006d72':'#000000', weight:selected?2.75:0.4,opacity:1,
      fillColor:selected?gradientFill(properties.color):selectedCode?'#fcfcf8':gradientFill(properties.color),
      fillOpacity:mapStyle==='prefectures'?1:0,lineCap:'round',lineJoin:'round'};
  };
  const geography = L.geoJSON(collection,{
    pane:geographyPane,renderer,interactive:Boolean(options.onPrefectureClick),bubblingMouseEvents:false,smoothFactor:0.5,
    style:styleFor,
    onEachFeature:(feature,layer)=>{
      if(feature.properties.code===selectedCode)selectedShapes.push(layer as L.Path);
      const shape=layer as L.Polygon;
      contextShapes.set(feature.properties.code,{shape,original:shape.getLatLngs()});
      if(options.onPrefectureClick){
        shape.on('click',event=>{
          L.DomEvent.stopPropagation(event);
          options.onPrefectureClick?.(feature.properties.code);
        });
      }
    },
  } as L.GeoJSONOptions<LandProperties> & L.PolylineOptions).addTo(map);
  const firstGeography=geography.getLayers().find(layer => (layer as L.Path).getElement?.()) as L.Path|undefined;
  const geographyRoot=(firstGeography?.getElement?.() as SVGPathElement|undefined)?.ownerSVGElement;
  if(geographyRoot) geographyRoot.style.pointerEvents='auto';
  for(const layer of geography.getLayers()){
    const path=(layer as L.Path).getElement?.() as SVGPathElement|undefined;
    if(path) path.style.pointerEvents='all';
  }
  if(geographyRoot&&!geographyRoot.querySelector('defs[data-camera-pref-gradients]')) geographyRoot.insertAdjacentHTML('afterbegin',`<defs data-camera-pref-gradients="true">${gradientDefinitions()}</defs>`);
  function markPath(code:string,resolution:'bundled'|'detail'):void {
    const path=contextShapes.get(code)?.shape.getElement();
    if(path){path.setAttribute('data-camera-code',code);path.setAttribute('data-camera-resolution',resolution);}
  }
  for(const code of contextShapes.keys())markPath(code,'bundled');
  for(const shape of selectedShapes)shape.bringToFront();
  const host = document.createElement('div');
  host.className='ma-prefecture-labels leaflet-zoom-hide';
  host.style.pointerEvents='none';
  map.getPane(namesPane)!.append(host);
  const labels = collection.features.flatMap(feature=>{
    const p = feature.properties, name = names.get(p.code);
    if(!name || !p.anchor || !p.anchor.every(Number.isFinite))return [];
    const label=document.createElement('span');
    label.className=`ma-prefecture-label${p.code===selectedCode?' is-selected':''}`;
    label.dataset.code=p.code;
    label.textContent=name.short;
    label.setAttribute('role','img');
    label.setAttribute('aria-label',`${name.full}${p.code===selectedCode?'，目前查看':''}`);
    label.hidden=true;
    host.append(label);
    return [{properties:p,name:name.short,nameLength:Array.from(name.short).length,element:label,latLng:L.latLng(p.anchor[1],p.anchor[0])}];
  }).sort((a,b)=>Number(b.properties.code===selectedCode)-Number(a.properties.code===selectedCode)
    || a.properties.code.localeCompare(b.properties.code));
  let destroyed=false, moving=false;
  let detail=false;

  const iconMetrics=new WeakMap<HTMLElement,{w:number;h:number;ml:number;mt:number}>();
  function refreshLabels():void {
    if(destroyed || moving)return;
    const font=largeNames?24:16;
    const size=map.getSize(),zoom=map.getZoom();
    let origin:DOMRect|null=null;
    const fitting:Array<{item:(typeof labels)[number];center:L.Point;rect:Rect}>=[];
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const item of labels){
      const center=map.latLngToContainerPoint(item.latLng);
      // Conservative CJK advance and line-height; fixed px, no shrink/displacement/leaders.
      const width=item.nameLength*font+HALO*2,height=font*1.25+HALO*2;
      if(!cameraLabelFits(item.properties.clearM,zoom,center,size,width,height))continue;
      const rect={left:center.x-width/2,top:center.y-height/2,right:center.x+width/2,bottom:center.y+height/2};
      fitting.push({item,center,rect});
      if(rect.left<minX)minX=rect.left;
      if(rect.top<minY)minY=rect.top;
      if(rect.right>maxX)maxX=rect.right;
      if(rect.bottom>maxY)maxY=rect.bottom;
    }
    // Read rendered fixed-pin rectangles once; a small spatial grid keeps 47 label checks inexpensive.
    const occupied=new Map<string,Rect[]>();
    const add=(rect:Rect)=>{for(const key of cells(rect)){
      const bucket=occupied.get(key) ?? [];bucket.push(rect);occupied.set(key,bucket);
    }};
    if(fitting.length>0){
      const icons=map.getPane('markerPane')?.querySelectorAll<HTMLElement>('.leaflet-marker-icon') ?? [];
      if(icons.length===0)origin=container.getBoundingClientRect();
      for(const icon of Array.from(icons)){
        if(icon.hidden || icon.style.display==='none' || icon.style.visibility==='hidden' || icon.style.opacity==='0')continue;
        const pos=(icon as HTMLElement & {_leaflet_pos?:L.Point})._leaflet_pos;
        let metrics=iconMetrics.get(icon);
        if(!metrics){
          const w=parseFloat(icon.style.width),h=parseFloat(icon.style.height);
          if(w>0 && h>0){
            metrics={w,h,ml:parseFloat(icon.style.marginLeft)||0,mt:parseFloat(icon.style.marginTop)||0};
            iconMetrics.set(icon,metrics);
          }
        }
        let rect:Rect;
        if(pos && metrics){
          const pt=map.layerPointToContainerPoint(pos);
          rect={left:pt.x+metrics.ml-CAMERA_GAP,top:pt.y+metrics.mt-CAMERA_GAP,right:pt.x+metrics.ml+metrics.w+CAMERA_GAP,bottom:pt.y+metrics.mt+metrics.h+CAMERA_GAP};
        }else{
          const bounds=icon.getBoundingClientRect();
          if(bounds.width<=0 || bounds.height<=0)continue;
          origin ??= container.getBoundingClientRect();
          rect={left:bounds.left-origin.left-CAMERA_GAP,top:bounds.top-origin.top-CAMERA_GAP,
            right:bounds.right-origin.left+CAMERA_GAP,bottom:bounds.bottom-origin.top+CAMERA_GAP};
        }
        if(rect.right<minX || rect.bottom<minY || rect.left>maxX || rect.top>maxY)continue;
        if(rect.right<0 || rect.bottom<0 || rect.left>size.x || rect.top>size.y)continue;
        // Clip gigantic custom icons to the viewport before allocating grid cells.
        add({left:Math.max(-CAMERA_GAP,rect.left),top:Math.max(-CAMERA_GAP,rect.top),
          right:Math.min(size.x+CAMERA_GAP,rect.right),bottom:Math.min(size.y+CAMERA_GAP,rect.bottom)});
      }
    }
    const shown=new Set<(typeof labels)[number]>();
    const shownCenters=new Map<(typeof labels)[number],L.Point>();
    for(const {item,center,rect} of fitting){
      if(cells(rect).some(key=>occupied.get(key)?.some(other=>intersects(rect,other))))continue;
      shown.add(item);
      shownCenters.set(item,center);
      // Padding is both the geometric halo budget and the neighbouring-name gap.
      add(rect);
    }
    if(host.hidden)host.hidden=false;
    host.classList.toggle('is-large',largeNames);
    for(const item of labels){
      const element=item.element;
      if(!shown.has(item)){
        if(!element.hidden)element.hidden=true;
        continue;
      }
      // Reuse the already projected container point; this only changes Leaflet's
      // coordinate space and avoids a second lat/lng projection per visible label.
      const point=map.containerPointToLayerPoint(shownCenters.get(item)!);
      const left=`${point.x}px`,top=`${point.y}px`;
      if(element.style.left!==left)element.style.left=left;
      if(element.style.top!==top)element.style.top=top;
      if(element.hidden)element.hidden=false;
    }
  }
  function onStart():void {if(!destroyed){moving=true;host.hidden=true;}}
  function onEnd():void {moving=false;refreshLabels();}
  map.on('movestart zoomstart',onStart);
  map.on('moveend zoomend resize',onEnd);
  const api:CameraBasemap={
    setLargeNames(v){if(destroyed)return;largeNames=v;refreshLabels();},
    setStreetTiles(v){api.setMapStyle(v?'streets':'prefectures');},
    setMapStyle(v){
      if(destroyed || mapStyle===v)return;
      mapStyle=v;
      container.classList.toggle('ma-camera-street-mode',mapStyle!=='prefectures');
      if(mapStyle==='streets'){
        openFreeMap?.destroy();openFreeMap=null;
        streetLayer ??= L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
          maxZoom:19,updateWhenZooming:false,keepBuffer:1,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
        streetLayer.addTo(map).bringToBack();
        tileStatus?.setStatus('loading', '地圖載入中…');
        trackStreetTiles();
      }else{
        tileStatus?.setStatus('ready');
        if(streetLayer && map.hasLayer(streetLayer))map.removeLayer(streetLayer);
        if(mapStyle==='minimal'&&!openFreeMap&&!openingOpenFreeMap){
          openingOpenFreeMap=true;
          void mountOpenFreeMap(map).then(base=>{
            openingOpenFreeMap=false;
            if(destroyed||mapStyle!=='minimal'){base.destroy();return;}
            openFreeMap=base;
          }).catch(()=>{openingOpenFreeMap=false;});
        }
        else {openFreeMap?.destroy();openFreeMap=null;}
      }
      geography.setStyle(styleFor);
      for(const shape of selectedShapes)if(map.hasLayer(shape))shape.bringToFront();
      refreshLabels();
    },
    setSelectedDetail(visible){
      if(destroyed || detail===visible)return;
      detail=visible;
      // Remove ONLY selected coarse geometry: opacity=0 still leaves ghost paths.
      for(const shape of selectedShapes){
        if(visible)geography.removeLayer(shape);
        else if(!geography.hasLayer(shape)){geography.addLayer(shape);shape.bringToFront();}
      }
      if(!visible && selectedCode)markPath(selectedCode,'bundled');
    },
    setContextGeometry(code,feature){
      if(destroyed || code===selectedCode)return;
      const entry=contextShapes.get(code);
      if(!entry)return;
      if(feature && (feature.properties?.code!==code || !['Polygon','MultiPolygon'].includes(feature.geometry?.type)))return;
      // Build coordinates off-map, then update the EXISTING path. Same paint/pane,
      // no duplicate coastlines, layer churn, interaction, or selected-overlay changes.
      const coordinates=feature?(L.GeoJSON.geometryToLayer(feature) as L.Polygon).getLatLngs():entry.original;
      entry.shape.setLatLngs(coordinates);
      markPath(code,feature?'detail':'bundled');
      for(const shape of selectedShapes)if(map.hasLayer(shape))shape.bringToFront();
      refreshLabels();
    },
    refreshLabels,
    destroy(){
      if(destroyed)return;
      destroyed=true;
      map.off('movestart zoomstart',onStart);
      map.off('moveend zoomend resize',onEnd);
      map.off('unload',api.destroy);
      host.remove();
      map.removeLayer(geography);
      if(streetLayer && map.hasLayer(streetLayer))map.removeLayer(streetLayer);
      openFreeMap?.destroy();
      tileStatus?.destroy();
      tileStatus = null;
      if(renderer && map.hasLayer(renderer))map.removeLayer(renderer);
      // Leaflet caches pane nodes; keep those empty reusable nodes registered.
      for(const pane of ownPanes)pane.replaceChildren();
      if(!hadBackground)container.classList.remove('ma-camera-basemap');
      if(mounted.get(map)===api)mounted.delete(map);
    },
  };
  mounted.set(map,api);
  map.once('unload',api.destroy);
  refreshLabels();
  return api;
}
