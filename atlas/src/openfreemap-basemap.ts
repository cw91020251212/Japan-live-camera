import L from 'leaflet';
import type {Map as MapLibreMap} from 'maplibre-gl';
import './camera-basemap.css';
import './openfreemap-basemap.css';

const STYLE_URL='https://tiles.openfreemap.org/styles/positron';
const ATTRIBUTION='OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap';
// Leaflet's CRS.EPSG3857 uses a 256px world at zoom 0, while MapLibre's
// vector source uses a 512px tile world.  Keep both views at the same scale.
const MAPLIBRE_ZOOM_OFFSET=-1;

export type OpenFreeMapBasemap={
  sync():void;
  destroy():void;
};

export async function mountOpenFreeMap(leafletMap:L.Map):Promise<OpenFreeMapBasemap>{
  const [{default:maplibregl}]=await Promise.all([
    import('maplibre-gl'),
    import('maplibre-gl/dist/maplibre-gl.css'),
  ]);
  const pane=leafletMap.getPane('openFreeMapBasemap') ?? leafletMap.createPane('openFreeMapBasemap');
  pane.style.zIndex='250';
  pane.style.pointerEvents='none';
  const mapContainer=leafletMap.getContainer();
  const mapPane=leafletMap.getPane('mapPane') ?? mapContainer;
  // Stay inside Leaflet's stacking context so the basemap appears above the
  // tile pane but below overlays, markers, and popups. Cancel
  // the parent mapPane transform below because MapLibre owns its camera.
  if(pane.parentElement!==mapPane)mapPane.appendChild(pane);
  pane.style.transformOrigin='0 0';
  // Leaflet panes are absolutely positioned and have no intrinsic dimensions.
  // Give this custom pane the full map size so MapLibre can measure its canvas.
  let lastWidth=-1,lastHeight=-1;
  const syncPaneSize=()=>{
    const size=leafletMap.getSize();
    if(size.x===lastWidth&&size.y===lastHeight)return false;
    lastWidth=size.x;lastHeight=size.y;
    pane.style.width=`${size.x}px`;
    pane.style.height=`${size.y}px`;
    return true;
  };
  let cachedOriginX = 0, cachedOriginY = 0, originMeasured = false;
  let lastAppliedTransform = '';
  const PURE_TRANSLATE3D = /^translate3d\(\s*([+-]?(?:\d+\.?\d*|\.\d+))px,\s*([+-]?(?:\d+\.?\d*|\.\d+))px,\s*0(?:px)?\s*\)$/;
  const syncPaneTransform=()=>{
    const inlineTransform = mapPane.style.transform;
    let transform = inlineTransform;
    if(!originMeasured || !inlineTransform){
      const computed=getComputedStyle(mapPane);
      if(!transform)transform=computed.transform;
      const [ox,oy]=computed.transformOrigin.split(/\s+/).map(value=>Number.parseFloat(value)||0);
      cachedOriginX=ox;cachedOriginY=oy;originMeasured=true;
    }
    const pure=transform?PURE_TRANSLATE3D.exec(transform):null;
    let nextTransform:string;
    if(pure){
      nextTransform=`translate3d(${-Number(pure[1])}px, ${-Number(pure[2])}px, 0px)`;
    }else if(!transform||transform==='none'){
      nextTransform='translate3d(0px, 0px, 0px)';
    }else{
      const matrix=new DOMMatrix(transform);
      const aroundOrigin=new DOMMatrix().translate(cachedOriginX,cachedOriginY).multiply(matrix).translate(-cachedOriginX,-cachedOriginY);
      nextTransform=aroundOrigin.inverse().toString();
    }
    if(nextTransform!==lastAppliedTransform){
      lastAppliedTransform=nextTransform;
      pane.style.transform=nextTransform;
    }
  };
  syncPaneSize();
  syncPaneTransform();
  const container=document.createElement('div');
  container.className='ma-openfreemap-basemap';
  Object.assign(container.style,{position:'absolute',inset:'0',width:'100%',height:'100%'});
  pane.replaceChildren(container);
  const center=leafletMap.getCenter();
  const map:MapLibreMap=new maplibregl.Map({
    container,
    style:STYLE_URL,
    center:[center.lng,center.lat],
    zoom:leafletMap.getZoom()+MAPLIBRE_ZOOM_OFFSET,
    interactive:false,
    attributionControl:false,
    fadeDuration:0,
  });
  leafletMap.attributionControl.addAttribution(ATTRIBUTION);
  let destroyed=false,syncFrame=0;
  const syncNow=()=>{
    if(destroyed)return;
    const resized=syncPaneSize();
    syncPaneTransform();
    const next=leafletMap.getCenter();
    map.jumpTo({center:[next.lng,next.lat],zoom:leafletMap.getZoom()+MAPLIBRE_ZOOM_OFFSET});
    if(resized)map.resize();
  };
  const sync=()=>{
    if(destroyed||syncFrame)return;
    syncFrame=requestAnimationFrame(()=>{syncFrame=0;syncNow();});
  };
  const onLoad=()=>{if(destroyed)return;lastWidth=-1;sync();};
  leafletMap.on('move zoom resize',sync);
  const api:OpenFreeMapBasemap={
    sync,
    destroy(){
      if(destroyed)return;
      destroyed=true;
      if(syncFrame)cancelAnimationFrame(syncFrame);
      leafletMap.off('move zoom resize',sync);
      map.remove();
      leafletMap.attributionControl.removeAttribution(ATTRIBUTION);
      container.remove();
      pane.remove();
    },
  };
  map.once('load',onLoad);
  lastWidth=-1;sync();
  return api;
}
