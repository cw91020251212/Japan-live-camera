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
  pane.style.zIndex='180';
  pane.style.pointerEvents='none';
  // Leaflet translates `.leaflet-map-pane` during a drag. Keep the MapLibre
  // pane as a sibling of that pane, fixed to the viewport, so the canvas is
  // not translated once by Leaflet and once again by MapLibre's camera.
  const mapContainer=leafletMap.getContainer();
  if(pane.parentElement!==mapContainer)mapContainer.appendChild(pane);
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
  syncPaneSize();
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
  let destroyed=false;
  const sync=()=>{
    if(destroyed)return;
    const resized=syncPaneSize();
    const next=leafletMap.getCenter();
    map.jumpTo({center:[next.lng,next.lat],zoom:leafletMap.getZoom()+MAPLIBRE_ZOOM_OFFSET});
    if(resized)map.resize();
  };
  const onLoad=()=>{if(destroyed)return;lastWidth=-1;sync();};
  leafletMap.on('move zoom resize',sync);
  const api:OpenFreeMapBasemap={
    sync,
    destroy(){
      if(destroyed)return;
      destroyed=true;
      leafletMap.off('move zoom resize',sync);
      map.remove();
      leafletMap.attributionControl.removeAttribution(ATTRIBUTION);
      container.remove();
    },
  };
  map.once('load',onLoad);
  lastWidth=-1;sync();
  return api;
}
