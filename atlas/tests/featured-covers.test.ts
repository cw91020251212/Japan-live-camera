// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {mountFeaturedCovers} from '../src/featured-covers';
import type {Catalog} from '../src/catalog';
const catalog=JSON.parse(readFileSync('public/catalog.json','utf8')) as Catalog;
it('keeps the three location cameras first and puts the nationwide YouTube collection last',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,catalog);
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid a'));
  expect(links).toHaveLength(4);
  expect(root.querySelector('.regional')!.nextElementSibling).toBe(root.querySelector('.featured-covers'));
  links.slice(0,3).forEach(a=>{
    const c=catalog.cameras.find(c=>c.id===new URL(a.href).searchParams.get('camera'))!;
    expect(c.hidden).toBe(false);
    expect(a.querySelector('img')!.src).toContain(c.embedUrl!.split('/').pop());
  });
  const collection=links[3]!;
  expect(collection.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
  expect(collection.getAttribute('aria-label')).toContain('YouTube 直播合集');
  expect(collection.querySelector('img')!.src).toContain('/vi/jL6x2Bfqdak/');
  expect(collection.querySelector('.featured-caption strong')!.textContent).toBe('日本多鏡頭 Live Camera 合集');
  expect(root.querySelector('iframe')).toBeNull();
});
it('keeps the nationwide collection visible when featured location cameras are absent',()=>{
  const root=document.createElement('main');root.innerHTML='<section class="regional"></section>';mountFeaturedCovers(root,{cameras:[],doors:[]});
  const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('.featured-cover-grid a'));
  expect(links).toHaveLength(1);
  expect(links[0]!.href).toBe('https://www.youtube.com/live/jL6x2Bfqdak?si=LsZYyhp_sZdq6txL');
});
