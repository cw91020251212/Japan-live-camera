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

/** Show as many legible labels as fit, without obscuring their own or another summit pin. */
export function visibleMountainLabels(candidates:MountainLabelCandidate[],viewport:LabelRect,obstacles:LabelRect[]=[]):Map<string,MountainLabelSide>{
  const result=new Map<string,MountainLabelSide>();
  const accepted:LabelRect[]=[];
  const ordered=[...candidates].sort((a,b)=>Number(b.selected)-Number(a.selected)||a.pin.top-b.pin.top||a.pin.left-b.pin.left||a.id.localeCompare(b.id));
  for(const candidate of ordered){
    for(const side of ['bottom','top','right','left'] as const){
      const label=atSide(candidate,side);
      if(!inside(label,viewport))continue;
      let blocked=false;
      for(const other of ordered){if(other.id!==candidate.id&&overlaps(label,other.pin)){blocked=true;break;}}
      if(blocked)continue;
      if(obstacles.some(obstacle=>overlaps(label,obstacle))||accepted.some(previous=>overlaps(label,previous)))continue;
      accepted.push(label);result.set(candidate.id,side);break;
    }
  }
  return result;
}
