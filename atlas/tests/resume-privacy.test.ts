// @vitest-environment jsdom
import {beforeEach,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {lastMap,rememberMap,rememberedCameraKey} from '../src/memory';
import {mountHome} from '../src/home';
import type {Catalog} from '../src/catalog';
const catalog:Catalog=JSON.parse(readFileSync('public/catalog.json','utf8'));
const camera=catalog.cameras.find(c=>!c.hidden&&/https?:\/\//.test(c.id))!;
const key='machi-atlas.preferences.v1';
beforeEach(()=>localStorage.clear());
it('keeps publisher titles and embedded URLs out of new memory entries',()=>{rememberMap(camera.regionId,camera.id);const v=localStorage.getItem(key)!;expect(v).not.toContain('https:');expect(v).not.toContain(camera.id);expect(lastMap()?.cameraId).toMatch(/^cam:[a-f0-9]{16}$/);});
it('upgrades the old entry, preserves other preferences and still resumes the same camera',()=>{localStorage.setItem(key,JSON.stringify({readingSize:'xl',last:{region:camera.regionId,cameraId:camera.id}}));const root=document.createElement('main');mountHome(root,catalog);const url=new URL(root.querySelector<HTMLAnchorElement>('.resume-last a')!.href);expect(url.searchParams.get('camera')).toBe(camera.id);expect(localStorage.getItem(key)).not.toContain('https:');expect(JSON.parse(localStorage.getItem(key)!).readingSize).toBe('xl');});
it('distinguishes every distinct public catalog ID used for resuming',()=>{const ids=new Set(catalog.cameras.map(c=>c.id));expect(new Set([...ids].map(rememberedCameraKey)).size).toBe(ids.size);});
