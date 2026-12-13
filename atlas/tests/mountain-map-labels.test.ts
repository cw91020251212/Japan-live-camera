import {describe,expect,it} from 'vitest';
import {mountainNumber,visibleMountainLabels,type LabelRect,type MountainLabelCandidate} from '../src/mountain-map-labels';

const rect=(left:number,top:number,right:number,bottom:number):LabelRect=>({left,top,right,bottom});
const candidate=(id:string,pin:LabelRect,label=rect(0,0,60,22),selected=false):MountainLabelCandidate=>({id,pin,label,selected});
const viewport=rect(0,0,360,780);

const placementRect=(item:MountainLabelCandidate,side:'bottom'|'top'|'right'|'left')=>{
  const w=item.label.right-item.label.left,h=item.label.bottom-item.label.top,p=item.pin,g=6,cx=(p.left+p.right)/2,cy=(p.top+p.bottom)/2;
  if(side==='top')return rect(cx-w/2,p.top-g-h,cx+w/2,p.top-g);
  if(side==='right')return rect(p.right+g,cy-h/2,p.right+g+w,cy+h/2);
  if(side==='left')return rect(p.left-g-w,cy-h/2,p.left-g,cy+h/2);
  return rect(cx-w/2,p.bottom+g,cx+w/2,p.bottom+g+h);
};
const overlaps=(a:LabelRect,b:LabelRect)=>a.left<b.right+2&&a.right>b.left-2&&a.top<b.bottom+2&&a.bottom>b.top-2;

describe('mountain labels',()=>{
  it('derives permanent display numbers from mountain IDs rather than current list order',()=>{
    expect(mountainNumber('m001')).toBe('001');
    expect(mountainNumber('m100')).toBe('100');
    expect(mountainNumber('unknown')).toBe('--');
  });
  it('uses alternate sides to retain separated names without covering any summit pin',()=>{
    const items=[candidate('a',rect(40,40,72,80)),candidate('b',rect(180,40,212,80)),candidate('c',rect(217,40,249,80))];
    const placements=visibleMountainLabels(items,viewport);
    expect(placements.size).toBe(3);
    const labels=[...placements].map(([id,side])=>placementRect(items.find(item=>item.id===id)!,side));
    expect(labels.every((label,index)=>labels.slice(index+1).every(other=>!overlaps(label,other)))).toBe(true);
    expect(labels.every((label,index)=>items.filter((_,pinIndex)=>pinIndex!==index).every(other=>!overlaps(label,other.pin)))).toBe(true);
    expect(placements.get('c')).not.toBe('bottom');
  });
  it('prioritizes the selected mountain when multiple pins compete for the same space',()=>{
    const items=[candidate('a',rect(100,100,132,140)),candidate('b',rect(100,100,132,140),undefined,true)];
    const obstacles=[rect(80,68,150,98),rect(132,105,205,135),rect(25,105,100,135)];
    const placements=visibleMountainLabels(items,viewport,obstacles);
    expect(placements.get('b')).toBe('bottom');
    expect(placements.has('a')).toBe(false);
  });
  it('suppresses labels clipped by the map edge or obscured by controls',()=>{
    const edge=candidate('edge',rect(340,760,372,800));
    expect(visibleMountainLabels([edge],viewport).size).toBe(0);
    const control=candidate('control',rect(120,20,152,60));
    expect(visibleMountainLabels([control],viewport,[rect(0,0,360,200)]).size).toBe(0);
  });
});
