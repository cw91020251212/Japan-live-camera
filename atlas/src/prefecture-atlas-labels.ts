import {PREF_GEOMETRY} from './prefecture-geometry';

/** Shared county anchors for horizontal labels on both prefecture maps. */
export const PREFECTURE_ATLAS_LABELS: Readonly<Record<string,{x:number;y:number}>> = Object.freeze(
  Object.fromEntries(Object.entries(PREF_GEOMETRY).map(([code,geometry])=>{
    const [x,y]=geometry.center;
    return [code,{x,y}];
  })),
);
