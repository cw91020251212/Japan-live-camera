import L from 'leaflet';
import type {Map as MapLibreMap} from 'maplibre-gl';
import './camera-basemap.css';
import './openfreemap-basemap.css';

const STYLE_URL='https://tiles.openfreemap.org/styles/positron';
const ATTRIBUTION='OpenFreeMap · © OpenMapTiles · Data from OpenStreetMap';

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
  // Leaflet panes are absolutely positioned and have no intrinsic dimensions.
  // Give this custom pane the full map size so MapLibre can measure its canvas.
  const syncPaneSize=()=>{
    const size=leafletMap.getSize();
    pane.style.width=`${size.x}px`;
    pane.style.height=`${size.y}px`;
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
    zoom:leafletMap.getZoom(),
    interactive:false,
    attributionControl:false,
    fadeDuration:0,
  });
  leafletMap.attributionControl.addAttribution(ATTRIBUTION);
  let destroyed=false;
  const sync=()=>{
    if(destroyed)return;
    syncPaneSize();
    const next=leafletMap.getCenter();
    map.jumpTo({center:[next.lng,next.lat],zoom:leafletMap.getZoom()});
    map.resize();
  };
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
  map.once('load',sync);
  sync();
  return api;
}
