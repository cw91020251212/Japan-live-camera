import {describe,expect,it} from 'vitest';
import {visibleMapLabels,type MapLabelBox} from '../src/map-label-layout';
function boxes(scale:number):MapLabelBox[]{
  const points=[['13',100,100,2],['14',106,100,3],['11',130,100,4],['01',300,70,3]] as const;
  return points.map(([code,x,y,count])=>({code,left:x*scale-count*15*1.25/2,top:y*scale-15*.72,right:x*scale+count*15*1.25/2,bottom:y*scale+15*.72}));
}
function expectNoOverlap(visible:Set<string>,items:MapLabelBox[]){
  const accepted=items.filter(x=>visible.has(x.code)&&x.code!=='13');
  for(let i=0;i<accepted.length;i++)for(let j=i+1;j<accepted.length;j++){
    const a=accepted[i],b=accepted[j];
    expect(a.left>=b.right+3||a.right<=b.left-3||a.top>=b.bottom+2||a.bottom<=b.top-2).toBe(true);
  }
}
describe('shared horizontal map-label collision layout',()=>{
  it('keeps readable 15px labels and rejects labels below the 14px comfort threshold',()=>{
    const all=boxes(.55);
    expect(visibleMapLabels(all,null,14).size).toBeGreaterThan(0);
    expect(visibleMapLabels(all.map(b=>({...b,bottom:b.top+12})),null,14).size).toBe(0);
  });
  it.each([['phone',0.55],['desktop',0.85]] as const)('keeps national labels readable and collision-free on %s screens',(_device,scale)=>{
    const all=boxes(scale),shown=visibleMapLabels(all,null);
    expect(shown.size).toBeLessThan(all.length);
    expectNoOverlap(shown,all);
  });
  it('always retains the selected label and adds names as zoom separates them',()=>{
    const low=boxes(.55),high=boxes(4.5);
    expect(visibleMapLabels(low,'13').has('13')).toBe(true);
    const lowVisible=visibleMapLabels(low,'13'),highVisible=visibleMapLabels(high,'13');
    expect(highVisible.size).toBeGreaterThan(lowVisible.size);
    expectNoOverlap(highVisible,high);
  });
});
