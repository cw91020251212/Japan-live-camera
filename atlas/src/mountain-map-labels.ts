export interface LabelRect {left:number;top:number;right:number;bottom:number}
export type MountainLabelSide='bottom'|'top'|'right'|'left';
export interface MountainLabelCandidate {id:string;label:LabelRect;pin:LabelRect;selected:boolean}

/** Stable display number shared by map markers, the directory and the in-map picker. */
export function mountainNumber(id:string):string{
  const digits=id.match(/^m(\d+)$/)?.[1];
  return digits?digits.padStart(2,'0'):'--';
}

const overlaps=(a:LabelRect,b:LabelRect,gap=2)=>
  a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
const inside=(rect:LabelRect,viewport:LabelRect)=>
  rect.left>=viewport.left&&rect.right<=viewport.right&&rect.top>=viewport.top&&rect.bottom<=viewport.bottom;
const atSide=(candidate:MountainLabelCandidate,side:MountainLabelSide):LabelRect=>{
  const width=candidate.label.right-candidate.label.left,height=candidate.label.bottom-candidate.label.top,pin=candidate.pin,gap=6;
  const centerX=(pin.left+pin.right)/2,centerY=(pin.top+pin.bottom)/2;
  if(side==='top')return {left:centerX-width/2,top:pin.top-gap-height,right:centerX+width/2,bottom:pin.top-gap};
  if(side==='right')return {left:pin.right+gap,top:centerY-height/2,right:pin.right+gap+width,bottom:centerY+height/2};
  if(side==='left')return {left:pin.left-gap-width,top:centerY-height/2,right:pin.left-gap,bottom:centerY+height/2};
  return {left:centerX-width/2,top:pin.bottom+gap,right:centerX+width/2,bottom:pin.bottom+gap+height};
};

const LABEL_GRID_CELL = 64;
const cellKey = (cx: number, cy: number) => ((cx & 0xffff) << 16) | (cy & 0xffff);
function addToGrid<T>(grid: Map<number, T[]>, rect: LabelRect, item: T): void {
  const x0 = Math.floor(rect.left / LABEL_GRID_CELL);
  const x1 = Math.floor(rect.right / LABEL_GRID_CELL);
  const y0 = Math.floor(rect.top / LABEL_GRID_CELL);
  const y1 = Math.floor(rect.bottom / LABEL_GRID_CELL);
  if (!Number.isFinite(x0) || !Number.isFinite(x1) || !Number.isFinite(y0) || !Number.isFinite(y1)) return;
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const key = cellKey(x, y);
      let bucket = grid.get(key);
      if (!bucket) { bucket = []; grid.set(key, bucket); }
      bucket.push(item);
    }
  }
}
function hitsGrid<T>(grid: Map<number, T[]>, rect: LabelRect, gap: number, test: (item: T) => boolean): boolean {
  const x0 = Math.floor((rect.left - gap) / LABEL_GRID_CELL);
  const x1 = Math.floor((rect.right + gap) / LABEL_GRID_CELL);
  const y0 = Math.floor((rect.top - gap) / LABEL_GRID_CELL);
  const y1 = Math.floor((rect.bottom + gap) / LABEL_GRID_CELL);
  if (!Number.isFinite(x0) || !Number.isFinite(x1) || !Number.isFinite(y0) || !Number.isFinite(y1)) return false;
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const bucket = grid.get(cellKey(x, y));
      if (!bucket) continue;
      for (const item of bucket) if (test(item)) return true;
    }
  }
  return false;
}

/** Show as many legible labels as fit, without obscuring their own or another summit pin. */
export function visibleMountainLabels(candidates:MountainLabelCandidate[],viewport:LabelRect,obstacles:LabelRect[]=[]):Map<string,MountainLabelSide>{
  const result=new Map<string,MountainLabelSide>();
  const ordered=[...candidates].sort((a,b)=>Number(b.selected)-Number(a.selected)||a.pin.top-b.pin.top||a.pin.left-b.pin.left||a.id.localeCompare(b.id));
  const useGrid=ordered.length>=20;
  const accepted:LabelRect[]=[];
  const pinGrid=useGrid?new Map<number,MountainLabelCandidate[]>():null;
  const acceptedGrid=useGrid?new Map<number,LabelRect[]>():null;
  if(pinGrid){for(const item of ordered)addToGrid(pinGrid,item.pin,item);}
  for(const candidate of ordered){
    for(const side of ['bottom','top','right','left'] as const){
      const label=atSide(candidate,side);
      if(!inside(label,viewport))continue;
      if(pinGrid){
        if(hitsGrid(pinGrid,label,2,other=>other.id!==candidate.id&&overlaps(label,other.pin)))continue;
      }else{
        let blocked=false;
        for(const other of ordered){if(other.id!==candidate.id&&overlaps(label,other.pin)){blocked=true;break;}}
        if(blocked)continue;
      }
      if(obstacles.some(obstacle=>overlaps(label,obstacle)))continue;
      if(acceptedGrid){
        if(hitsGrid(acceptedGrid,label,2,previous=>overlaps(label,previous)))continue;
        addToGrid(acceptedGrid,label,label);
      }else{
        if(accepted.some(previous=>overlaps(label,previous)))continue;
        accepted.push(label);
      }
      result.set(candidate.id,side);break;
    }
  }
  return result;
}
