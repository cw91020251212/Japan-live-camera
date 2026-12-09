import L from 'leaflet';
import type {Feature, MultiPolygon, Polygon} from 'geojson';
import extents from './live-boundary-extents.json';

const boundsByCode:Readonly<Record<string,readonly number[]>>=extents;
export const BOUNDARY_COLOR='#006d72';
const paneName='prefectureBoundary';

/** Extents accompany their source polygons, so initial fit never has to wait for I/O. */
export function liveBoundaryBounds(code:string):L.LatLngBounds {
  const b=boundsByCode[code];
  if(!b||b.length!==4)throw new Error(`Missing administrative extent: ${code}`);
  const [west,south,east,north]=b;
  return L.latLngBounds([south,west],[north,east]);
}

export function fetchLiveBoundary(code:string,signal:AbortSignal):Promise<Feature<Polygon|MultiPolygon>> {
  if(!Object.hasOwn(boundsByCode,code))return Promise.reject(new Error('Unknown prefecture'));
  return fetch(`/prefecture-boundaries/${code}.json`,{signal}).then(async response=>{
    if(!response.ok)throw new Error('Boundary request failed');
    const feature=await response.json();
    if(feature?.type!=='Feature'||feature.properties?.code!==code||
      !['Polygon','MultiPolygon'].includes(feature.geometry?.type)||!feature.geometry.coordinates?.length){
      throw new Error('Unexpected prefecture boundary');
    }
    return feature;
  });
}

/** The white casing and dark teal edge remain legible against the surrounding prefectures and the sea. */
export function addLiveBoundary(map:L.Map,feature:Feature<Polygon|MultiPolygon>):void {
  const pane=map.getPane(paneName)??map.createPane(paneName);
  pane.style.zIndex='350'; // tiles:200; overlay/spider legs:400; marker shadow:500; markers:600
  pane.style.pointerEvents='none';
  pane.setAttribute('aria-hidden','true');
  const shape=L.GeoJSON.geometryToLayer(feature,{interactive:false,pane:paneName}) as L.Polygon;
  const paths=shape.getLatLngs() as L.LatLng[][][];
  const style={pane:paneName,interactive:false,bubblingMouseEvents:false,smoothFactor:.65,lineCap:'round' as const,lineJoin:'round' as const};
  L.polygon(paths,{...style,className:'ma-boundary-halo',fill:false,color:'#fffef5',opacity:.98,weight:5.5}).addTo(map);
  shape.options.className='ma-county-boundary';
  Object.assign(shape.options,style);
  shape.setStyle({color:BOUNDARY_COLOR,opacity:1,weight:2.75,fill:true,fillColor:'#c4e2d5',fillOpacity:1});
  shape.addTo(map);
}
