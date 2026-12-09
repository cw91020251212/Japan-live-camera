// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountFeaturedCovers} from '../src/featured-covers';
import type {Catalog} from '../src/catalog';
const catalog=JSON.parse(readFileSync('public/catalog.json','utf8')) as Catalog;
it('opens each featured cover at its matching camera rather than an unrelated video',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,catalog);
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid a'));expect(links).toHaveLength(3);
  expect(root.querySelector('.regional')!.nextElementSibling).toBe(root.querySelector('.featured-covers'));links.forEach(a=>{const c=catalog.cameras.find(c=>c.id===new URL(a.href).searchParams.get('camera'))!;expect(c.hidden).toBe(false);expect(a.querySelector('img')!.src).toContain(c.embedUrl!.split('/').pop());});expect(root.querySelector('iframe')).toBeNull();
});
it('omits the featured section if all its cameras are hidden or removed',()=>{const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,{cameras:[],doors:[]});expect(root.querySelector('.featured-covers')).toBeNull();});
