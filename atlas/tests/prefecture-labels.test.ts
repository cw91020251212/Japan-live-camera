// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {PREFECTURES} from '../src/regions';
import {PREF_GEOMETRY} from '../src/prefecture-geometry';
import {PREFECTURE_LABELS} from '../src/prefecture-labels';
import {mountPrefectureAtlas} from '../src/prefecture-atlas';

type Point=[number,number];
const rings=(d:string)=>d.split('Z').filter(s=>s.trim()).map(s=>Array.from(s.matchAll(/[ML]([\d.-]+),([\d.-]+)/g),m=>[Number(m[1]),Number(m[2])] as Point));
const area=(ring:Point[])=>Math.abs(ring.reduce((sum,a,i)=>{const b=ring[(i+1)%ring.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2);
function inside(x:number,y:number,ring:Point[]){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}

describe('all-prefecture world-scale native labels',()=>{
  it('has exactly the 47 data codes and finite curated layouts',()=>{
    expect(Object.keys(PREFECTURE_LABELS)).toHaveLength(47);
    expect(Object.keys(PREFECTURE_LABELS).sort()).toEqual(PREFECTURES.map(p=>p.code).sort());
    for(const l of Object.values(PREFECTURE_LABELS)){
      expect([l.x,l.y,l.font,l.angle??0].every(Number.isFinite)).toBe(true);
      expect(l.font).toBeGreaterThan(0);
    }
  });
  it.each(PREFECTURES)('anchors $zh on its own largest mainland/island polygon, never a multi-island bounds center',p=>{
    const l=PREFECTURE_LABELS[p.code];
    const main=rings(PREF_GEOMETRY[p.code].d).sort((a,b)=>area(b)-area(a))[0];
    expect(inside(l.x,l.y,main)).toBe(true);
    for(const other of PREFECTURES.filter(q=>q!==p))expect(rings(PREF_GEOMETRY[other.code].d).some(r=>inside(l.x,l.y,r))).toBe(false);
  });
  it('keeps exact Hong Kong Traditional names on existing SVG links and enlarges all labels with one world transform',()=>{
    history.replaceState(null,'','/prefecture-map');
    const root=document.createElement('main');document.body.append(root);mountPrefectureAtlas(root,new URLSearchParams('area=kanto&find=東京'));
    const labels=Array.from(root.querySelectorAll<SVGTextElement>('.pa-name'));
    expect(labels.map(t=>t.textContent)).toEqual(PREFECTURES.map(p=>p.zh));
    expect(new Set(labels.map(t=>t.dataset.mapCode)).size).toBe(47);
    for(const t of labels){
      expect(t.style.display).not.toBe('none');expect(t.hasAttribute('hidden')).toBe(false);
      expect(t.closest('.pa-world')).not.toBeNull();
      const a=t.closest('a')!;expect(a.getAttribute('data-map-code')).toBe(t.dataset.mapCode);
      expect(a.getAttribute('href')).toContain(`/places/${t.dataset.mapCode}?`);
      expect(a.getAttribute('href')).toContain('area=kanto');
    }
    for(const code of ['12','25'])expect(root.querySelector(`.pa-name[data-map-code="${code}"]`)!.querySelectorAll('tspan')).toHaveLength(3);
    expect(PREFECTURE_LABELS['01'].font).toBeGreaterThan(PREFECTURE_LABELS['13'].font*3);
    expect(PREFECTURE_LABELS['14'].font).toBeLessThan(PREFECTURE_LABELS['09'].font);
    const world=root.querySelector('.pa-world')!,before=world.getAttribute('transform');
    root.querySelector<HTMLButtonElement>('.pa-in')!.click();expect(world.getAttribute('transform')).not.toBe(before);
    for(const t of labels)expect(Number(t.getAttribute('font-size'))).toBe(PREFECTURE_LABELS[t.dataset.mapCode!].font);
    root.querySelector<HTMLButtonElement>('.pa-reset')!.click();expect(world.getAttribute('transform')).toBe(before);
    expect(root.querySelectorAll('.pa-name')).toHaveLength(47);root.remove();
  });
});
