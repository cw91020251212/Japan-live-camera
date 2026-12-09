// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {mountPrefectureAtlas} from '../src/prefecture-atlas';

// Keep the real viewport + renderer together, controlling only the browser clock.
let root: HTMLElement, svg: SVGSVGElement, world: SVGGElement;
let frames: Map<number, FrameRequestCallback>;
function frame(){ const ready=[...frames.values()];frames.clear();for(const fn of ready)fn(16); }
function pointer(target:EventTarget,type:string,id:number,x:number,y:number){
  const e=new MouseEvent(type,{button:0,clientX:x,clientY:y,bubbles:true,cancelable:true});
  Object.defineProperties(e,{pointerId:{value:id},pointerType:{value:'touch'}});target.dispatchEvent(e);
}
const transform=()=>world.getAttribute('transform');
const btn=(name:string)=>root.querySelector<HTMLButtonElement>(name)!;
beforeEach(()=>{
  let id=0;frames=new Map();
  vi.spyOn(window,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++id,cb);return id;});
  vi.spyOn(window,'cancelAnimationFrame').mockImplementation(n=>{frames.delete(n);});
  history.replaceState(null,'','/prefecture-map');root=document.createElement('main');document.body.append(root);
  mountPrefectureAtlas(root,new URLSearchParams('pref=23'));svg=root.querySelector('.pa-svg')!;world=root.querySelector('.pa-world')!;
});
afterEach(()=>{root.remove();vi.restoreAllMocks();});

describe('atlas gesture painting',()=>{
  it('moves at the country overview, merges a burst into one frame, and paints the last input on release',()=>{
    const start=transform(), path=root.querySelector('.pa-shape')!;
    pointer(path,'pointerdown',1,150,170);
    for(let i=1;i<=12;i++)pointer(window,'pointermove',1,150+i*2,170+i);
    expect(transform()).toBe(start);expect(frames.size).toBe(1);frame();
    const middle=transform();expect(middle).not.toBe(start);
    pointer(window,'pointermove',1,195,198);pointer(window,'pointerup',1,195,198);
    expect(transform()).not.toBe(middle);expect(frames.size).toBe(0);
    expect(history.state.atlasCamera.scope).toBe('free');
    btn('.pa-reset').click();expect(transform()).toBe(start);
  });
  it('does not remeasure controls or relayout visible text positions while panning at the same scale',()=>{
    btn('.pa-locate').click();
    const name=root.querySelector<SVGTextElement>('.pa-name[data-map-code="23"]')!;
    expect(name.style.display).not.toBe('none');const attrs=vi.spyOn(name,'setAttribute');
    const readButton=vi.spyOn(btn('.pa-reset'),'getBoundingClientRect');
    const wrapper=root.querySelector('.pa-zoom')!;const readZoom=vi.spyOn(wrapper,'getBoundingClientRect');
    const before=transform();pointer(svg,'pointerdown',3,170,170);
    for(let i=1;i<=5;i++){pointer(window,'pointermove',3,170+i*3,170+i*2);frame();}
    pointer(window,'pointerup',3,185,180);
    expect(transform()).not.toBe(before);expect(name.style.display).not.toBe('none');
    expect(attrs.mock.calls.filter(([key])=>key==='x'||key==='y')).toHaveLength(0);
    expect(readButton).not.toHaveBeenCalled();expect(readZoom).not.toHaveBeenCalled();
  });
  it('discards a queued drag frame when the user restores the full map',()=>{
    const initial=transform();btn('.pa-locate').click();pointer(svg,'pointerdown',1,150,170);
    pointer(window,'pointermove',1,180,188);expect(frames.size).toBe(1);
    btn('.pa-reset').click();expect(transform()).toBe(initial);frame();expect(transform()).toBe(initial);
  });
});
