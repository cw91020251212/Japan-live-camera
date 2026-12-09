// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { mountHome } from '../src/home';
import { mapHref,search } from '../src/ui';
import type { Catalog } from '../src/catalog';
const catalog:Catalog=JSON.parse(readFileSync('public/catalog.json','utf8'));
describe('national homepage and region hand-off',()=>{
 let root:HTMLElement;beforeEach(()=>{document.body.innerHTML='<main></main>';root=document.querySelector('main')!;history.replaceState({},'','/');mountHome(root,catalog)});
 it('replaces eight map cards with a seven-chapter prefecture directory',()=>{expect(root.querySelectorAll('a.region-card,[data-view]')).toHaveLength(0);expect(root.querySelectorAll('.prefecture-list a')).toHaveLength(7);expect(root.querySelectorAll('.chapter-picker option')).toHaveLength(7);expect(root.querySelector('.prefecture-list a')!.getAttribute('href')).toBe('/places/01?area=north');});
 it('finds a Japanese place and a Chinese prefecture, and preserves the raw ID in a deep link',()=>{for(const q of ['新宿駅','靜岡縣','東京']){const a=search(catalog.cameras,q);expect(a.length).toBeGreaterThan(0);expect(a.some(c=>c.hidden)).toBe(false);let u=new URL(mapHref(a[0]),'https://example.org');expect(u.searchParams.get('camera')).toBe(a[0].id);}});
 it('shows a result only for matching catalog entries typed in the camera search',()=>{const input=root.querySelector<HTMLInputElement>('#spot')!;input.value='東京';input.dispatchEvent(new Event('input'));const result=root.querySelector<HTMLElement>('.result-box')!;expect(result.hidden).toBe(false);expect(result.querySelectorAll('.match-list a').length).toBeGreaterThan(0);const link=result.querySelector('a')!.getAttribute('href')!;const url=new URL(link,'https://example.org');const c=catalog.cameras.find(x=>x.id===url.searchParams.get('camera'));expect(c).toBeTruthy();expect(url.pathname).toBe('/map/'+c!.regionId);});
 it('handles no matches, clearing and escape',()=>{const input=root.querySelector<HTMLInputElement>('#spot')!;input.value='xxxxno-such-place';input.dispatchEvent(new Event('input'));expect(root.querySelector('.no-result')).not.toBeNull();input.value='';input.dispatchEvent(new Event('input'));expect(root.querySelector<HTMLElement>('.result-box')!.hidden).toBe(true);input.value='北海道';input.dispatchEvent(new Event('input'));document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));expect(root.querySelector<HTMLElement>('.result-box')!.hidden).toBe(true);});
 it('switches editorial photography and captions without implying a livestream',()=>{root.querySelector<HTMLButtonElement>('[data-shift="1"]')!.click();expect(root.querySelector('.photo-place')!.textContent).toContain('富士吉田');expect(root.querySelector('.photo-switch b')!.textContent).toBe('02');});
});
