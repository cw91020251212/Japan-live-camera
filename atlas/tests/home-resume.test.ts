// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {beforeEach,expect,it} from 'vitest';
import {mountHome} from '../src/home';
import {rememberMap} from '../src/memory';
import type {Catalog} from '../src/catalog';
const catalog:Catalog=JSON.parse(readFileSync('public/catalog.json','utf8'));
const tokyo=catalog.cameras.find(c=>!c.hidden&&c.prefectureJa==='東京都')!;
const other=catalog.cameras.find(c=>!c.hidden&&c.regionId==='kanto'&&c.prefectureJa!=='東京都')!;
beforeEach(()=>{localStorage.clear();history.replaceState(null,'','/');document.body.innerHTML='<main class="home-main"></main>';});
function resume(){const root=document.querySelector<HTMLElement>('main')!;mountHome(root,catalog);return root.querySelector<HTMLAnchorElement>('.resume-last a')!;}
it('restores the same prefecture and matching camera, after the directory',()=>{
 rememberMap('kanto',tokyo.id,'13');const a=resume(),u=new URL(a.href);
 expect(u.pathname).toBe('/map/kanto');expect(u.searchParams.get('pref')).toBe('13');expect(u.searchParams.get('camera')).toBe(tokyo.id);expect(a.closest('.resume-last')!.previousElementSibling?.className).toBe('home-feature-links');
});
it('never pairs a saved prefecture with a camera from another prefecture in the same region',()=>{
 rememberMap('kanto',other.id,'13');const a=resume(),u=new URL(a.href);
 expect(u.searchParams.get('pref')).toBe('13');expect(u.searchParams.has('camera')).toBe(false);expect(a.textContent).toContain('東京都鏡頭地圖');
});
it('keeps the prefecture label when a camera is missing and preserves the unscoped legacy route',()=>{
 rememberMap('kanto','missing-camera','13');expect(resume().getAttribute('href')).toBe('/map/kanto?pref=13');
 rememberMap('kanto',other.id);const u=new URL(resume().href);expect(u.searchParams.has('pref')).toBe(false);expect(u.searchParams.get('camera')).toBe(other.id);
});
it('removes the revisit entrance when device memory is cleared',()=>{
 rememberMap('kanto',tokyo.id,'13');resume();localStorage.clear();window.dispatchEvent(new Event('atlas-memory-change'));expect(document.querySelector<HTMLElement>('.resume-last')!.hidden).toBe(true);expect(document.querySelector('.resume-last a')).toBeNull();
});
